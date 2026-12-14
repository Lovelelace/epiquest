import { schema, type SrdDatabase } from "@epiquest/db";
import type { Account, LoginRequest, RegisterRequest } from "@epiquest/schemas";
import { Inject, Injectable } from "@nestjs/common";
import { and, eq, gt, lte } from "drizzle-orm";
import { AUTH_DATABASE } from "./auth-database.js";
import { emailTaken, invalidCredentials, rejectIfLimited, unauthenticated } from "./auth-errors.js";
import { AUTH_LIMITERS, type AuthLimiters } from "./auth-limits.js";
import { PASSWORD_HASHER, type PasswordHasher } from "./password-hasher.js";
import { hashSessionToken, newSessionToken, SESSION_DURATION_MS } from "./session-token.js";

const { sessions, users } = schema;

/** Jeton d'injection de l'horloge des sessions, remplacée dans les tests. */
export const AUTH_CLOCK = Symbol("AUTH_CLOCK");
export type Clock = () => Date;

/** Session ouverte : le jeton en clair, à mettre dans le cookie, et le compte. */
export interface OpenedSession {
  token: string;
  account: Account;
}

type UserRow = typeof users.$inferSelect;

const toAccount = ({ id, email, displayName }: UserRow): Account => ({ id, email, displayName });

/** Code PostgreSQL d'une contrainte d'unicité violée (deux inscriptions simultanées). */
const UNIQUE_VIOLATION = "23505";

function isUniqueViolation(error: unknown): boolean {
  const cause = error instanceof Error && "cause" in error ? error.cause : error;
  return typeof cause === "object" && cause !== null && "code" in cause
    ? cause.code === UNIQUE_VIOLATION
    : false;
}

/**
 * Comptes et sessions (ADR 0005). Le mot de passe en clair ne quitte jamais ce service : il
 * n'est ni enregistré, ni journalisé, ni renvoyé (SEC-04).
 */
@Injectable()
export class AuthService {
  /** Empreinte factice, vérifiée pour une adresse inconnue : même durée qu'un vrai compte. */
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
    if (!user) throw new Error("Compte enregistré sans ligne renvoyée");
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

  /** Ferme la session du jeton, s'il en a une. Sans effet sinon. */
  async logout(token: string | undefined): Promise<void> {
    if (token === undefined) return;
    await this.db.delete(sessions).where(eq(sessions.tokenHash, hashSessionToken(token)));
  }

  /** Compte de la session du jeton ; refuse un jeton absent, inconnu ou expiré. */
  async accountFor(token: string | undefined): Promise<Account> {
    if (token === undefined) throw unauthenticated();
    const [row] = await this.db
      .select({ user: users })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(
        and(eq(sessions.tokenHash, hashSessionToken(token)), gt(sessions.expiresAt, this.clock())),
      )
      .limit(1);
    if (!row) throw unauthenticated();
    return toAccount(row.user);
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
