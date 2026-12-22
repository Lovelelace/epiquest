import {
  accountSchema,
  appSessionSchema,
  loginRequestSchema,
  registerRequestSchema,
  type Account,
  type AppSession,
} from "@epiquest/schemas";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
  UseFilters,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { APP_CONFIG } from "../../shared/config/config.module.js";
import type { AppConfig } from "../../shared/config/config.js";
import { parseOrReject } from "../../shared/validation/parse-or-reject.js";
import { TooManyAttemptsFilter } from "../../shared/rate-limit/too-many-attempts.filter.js";
import { AuthService, type OpenedSession } from "./auth.service.js";
import { sessionTokenFrom } from "./request-token.js";
import { SESSION_COOKIE, sessionCookieOptions } from "./session-cookie.js";

/** Sign-up, sign-in, sign-out and the signed-in account (ADR 0005). */
@Controller("auth")
@UseFilters(TooManyAttemptsFilter)
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /** Creates an account and opens its session: `{ "email", "displayName", "password" }`. */
  @Post("register")
  async register(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Account> {
    const input = parseOrReject(registerRequestSchema, body, "Invalid sign-up.");
    return this.startSession(response, await this.auth.register(input, clientIp(request)));
  }

  /** Opens a session: `{ "email", "password" }`. */
  @Post("login")
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Account> {
    const input = parseOrReject(loginRequestSchema, body, "Invalid sign-in.");
    return this.startSession(response, await this.auth.login(input, clientIp(request)));
  }

  /** Same as `register`, for the mobile app: the token is in the response, without a cookie. */
  @Post("app/register")
  async registerFromApp(@Body() body: unknown, @Req() request: Request): Promise<AppSession> {
    const input = parseOrReject(registerRequestSchema, body, "Invalid sign-up.");
    return appSessionSchema.parse(await this.auth.register(input, clientIp(request)));
  }

  /** Same as `login`, for the mobile app: the token is in the response, without a cookie. */
  @Post("app/login")
  @HttpCode(HttpStatus.OK)
  async loginFromApp(@Body() body: unknown, @Req() request: Request): Promise<AppSession> {
    const input = parseOrReject(loginRequestSchema, body, "Invalid sign-in.");
    return appSessionSchema.parse(await this.auth.login(input, clientIp(request)));
  }

  /** Closes the session and clears the cookie, whether or not a session is open. */
  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.logout(sessionTokenFrom(request.headers));
    // Express 5 ignores `maxAge` here and sets an expiration date in the past.
    response.clearCookie(SESSION_COOKIE, sessionCookieOptions(this.config.secureCookies));
  }

  /** Account of the open session, or `401 UNAUTHENTICATED`. */
  @Get("me")
  me(@Req() request: Request): Promise<Account> {
    return this.auth.accountFor(sessionTokenFrom(request.headers));
  }

  private startSession(response: Response, { token, account }: OpenedSession): Account {
    response.cookie(SESSION_COOKIE, token, sessionCookieOptions(this.config.secureCookies));
    return accountSchema.parse(account);
  }
}

/** Client address, for the attempt limit. Behind a proxy, see `trust proxy`. */
const clientIp = (request: Request) => request.ip ?? request.socket.remoteAddress ?? "unknown";
