import { schema, type SrdDatabase } from "@epiquest/db";
import type { Account, LoginRequest, RegisterRequest } from "@epiquest/schemas";
import { Inject, Injectable } from "@nestjs/common";
import { and, eq, gt, lte } from "drizzle-orm";
import { AUTH_DATABASE } from "./auth-database.js";
import { rejectIfLimited } from "../../shared/rate-limit/too-many-attempts.js";
import { emailTaken, invalidCredentials, unauthenticated } from "./auth-errors.js";
import { AUTH_LIMITERS, type AuthLimiters } from "./auth-limits.js";
import { PASSWORD_HASHER, type PasswordHasher } from "./password-hasher.js";
import {
  type SessionHandshake,
  sessionTokenFrom,
  sessionTokenFromHandshake,
  type SessionHeaders,
} from "./request-token.js";
import { readCookie, SESSION_COOKIE } from "./session-cookie.js";
import { hashSessionToken, newSessionToken, SESSION_DURATION_MS } from "./session-token.js";

const { sessions, users } = schema;

/** Injection token for the session clock, replaced in tests. */
export const AUTH_CLOCK = Symbol("AUTH_CLOCK");
export type Clock = () => Date;

/** Opened session: the plain token, to put in the cookie, and the account. */
export interface OpenedSession {
  token: string;
  account: Account;
}

type UserRow = typeof users.$inferSelect;

const toAccount = ({ id, email, displayName }: UserRow): Account => ({ id, email, displayName });

/** PostgreSQL code for a violated unique constraint (two simultaneous sign-ups). */
const UNIQUE_VIOLATION = "23505";

function isUniqueViolation(error: unknown): boolean {
  const cause = error instanceof Error && "cause" in error ? error.cause : error;
  return typeof cause === "object" && cause !== null && "code" in cause
    ? cause.code === UNIQUE_VIOLATION
    : false;
}

/**
 * Accounts and sessions (ADR 0005). The plain password never leaves this service: it is
 * never stored, logged or returned (SEC-04).
 */
@Injectable()
export class AuthService {
  /** Decoy hash, verified for an unknown address: same duration as a real account. */
  private decoyHash: Promise<string> | undefined;

  constructor(
    @Inject(AUTH_DATABASE) private readonly db: SrdDatabase,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    @Inject(AUTH_LIMITERS) private readonly limiters: AuthLimiters,
    @Inject(AUTH_CLOCK) private readonly clock: Clock,
  ) {}

  async register(request: RegisterRequest, ip: string): Promise<OpenedSession> {
    rejectIfLimited(this.limiters.registerPerIp.hit(ip));
    if (await this.findUserByEmail(request.email)) throw emailTaken();
    const passwordHash = await this.hasher.hash(request.password);
    let user: UserRow | undefined;
    try {
      [user] = await this.db
        .insert(users)
        .values({ email: request.email, displayName: request.displayName, passwordHash })
        .returning();
    } catch (error) {
      if (isUniqueViolation(error)) throw emailTaken();
      throw error;
    }
    if (!user) throw new Error("Account inserted but no row returned");
    return this.openSession(user);
  }

  async login({ email, password }: LoginRequest, ip: string): Promise<OpenedSession> {
    rejectIfLimited(this.limiters.loginPerIp.hit(ip), this.limiters.loginPerEmail.hit(email));
    const user = await this.findUserByEmail(email);
    const matches = await this.hasher.verify(user?.passwordHash ?? (await this.decoy()), password);
    if (!user || !matches) throw invalidCredentials();
    this.limiters.loginPerEmail.reset(email);
    await this.db
      .delete(sessions)
      .where(and(eq(sessions.userId, user.id), lte(sessions.expiresAt, this.clock())));
    return this.openSession(user);
  }

  /** Closes the token's session, if it has one. No effect otherwise. */
  async logout(token: string | undefined): Promise<void> {
    if (token === undefined) return;
    await this.db.delete(sessions).where(eq(sessions.tokenHash, hashSessionToken(token)));
  }

  /** Account of the token's session; rejects a missing, unknown or expired token. */
  async accountFor(token: string | undefined): Promise<Account> {
    const account = await this.findAccount(token);
    if (!account) throw unauthenticated();
    return account;
  }

  /**
   * Account of a request, from the web app (cookie) or the mobile app (bearer token). For the
   * other features: they never read the session themselves (ARCH-14).
   */
  accountForHeaders(headers: SessionHeaders): Promise<Account> {
    return this.accountFor(sessionTokenFrom(headers));
  }

  /**
   * Same as `accountForHeaders`, but `null` instead of `401` without a valid session: for routes
   * that a visitor may also open (an invitation preview).
   */
  optionalAccountForHeaders(headers: SessionHeaders): Promise<Account | null> {
    return this.findAccount(sessionTokenFrom(headers));
  }

  /** Account of a Socket.IO connection, from either app, or `null`. */
  optionalAccountForHandshake(handshake: SessionHandshake): Promise<Account | null> {
    return this.findAccount(sessionTokenFromHandshake(handshake));
  }

  /**
   * Web only, for what the mobile app does not use yet. Account of the session whose cookie is in a `Cookie` header (HTTP request or Socket.IO
   * handshake). For the other features: they never read the cookie themselves (ARCH-14).
   */
  accountForCookies(cookieHeader: string | undefined): Promise<Account> {
    return this.accountFor(readCookie(cookieHeader, SESSION_COOKIE));
  }

  /**
   * Same as `accountForCookies`, but `null` instead of `401` without a valid session: for routes
   * that a visitor may also open (an invitation preview).
   */
  optionalAccountForCookies(cookieHeader: string | undefined): Promise<Account | null> {
    return this.findAccount(readCookie(cookieHeader, SESSION_COOKIE));
  }

  /** Account of the token's session, or `null` for a missing, unknown or expired token. */
  private async findAccount(token: string | undefined): Promise<Account | null> {
    if (token === undefined) return null;
    const [row] = await this.db
      .select({ user: users })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(
        and(eq(sessions.tokenHash, hashSessionToken(token)), gt(sessions.expiresAt, this.clock())),
      )
      .limit(1);
    return row ? toAccount(row.user) : null;
  }

  private async openSession(user: UserRow): Promise<OpenedSession> {
    const token = newSessionToken();
    const expiresAt = new Date(this.clock().getTime() + SESSION_DURATION_MS);
    await this.db
      .insert(sessions)
      .values({ userId: user.id, tokenHash: hashSessionToken(token), expiresAt });
    return { token, account: toAccount(user) };
  }

  private async findUserByEmail(email: string): Promise<UserRow | undefined> {
    const [user] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    return user;
  }

  private decoy(): Promise<string> {
    this.decoyHash ??= this.hasher.hash(newSessionToken());
    return this.decoyHash;
  }
}
