import {
  accountSchema,
  loginRequestSchema,
  registerRequestSchema,
  type Account,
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
import { TooManyAttemptsFilter } from "./too-many-attempts.filter.js";
import { AuthService, type OpenedSession } from "./auth.service.js";
import { readCookie, SESSION_COOKIE, sessionCookieOptions } from "./session-cookie.js";

/** Inscription, connexion, déconnexion et compte connecté (ADR 0005). */
@Controller("auth")
@UseFilters(TooManyAttemptsFilter)
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /** Crée un compte et ouvre sa session : `{ "email", "displayName", "password" }`. */
  @Post("register")
  async register(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Account> {
    const input = parseOrReject(registerRequestSchema, body, "Inscription invalide.");
    return this.startSession(response, await this.auth.register(input, clientIp(request)));
  }

  /** Ouvre une session : `{ "email", "password" }`. */
  @Post("login")
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Account> {
    const input = parseOrReject(loginRequestSchema, body, "Connexion invalide.");
    return this.startSession(response, await this.auth.login(input, clientIp(request)));
  }

  /** Ferme la session et efface le cookie, qu'une session soit ouverte ou non. */
  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.logout(sessionToken(request));
    // Express 5 ignore `maxAge` ici et met une date d'expiration passée.
    response.clearCookie(SESSION_COOKIE, sessionCookieOptions(this.config.secureCookies));
  }

  /** Compte de la session ouverte, ou `401 UNAUTHENTICATED`. */
  @Get("me")
  me(@Req() request: Request): Promise<Account> {
    return this.auth.accountFor(sessionToken(request));
  }

  private startSession(response: Response, { token, account }: OpenedSession): Account {
    response.cookie(SESSION_COOKIE, token, sessionCookieOptions(this.config.secureCookies));
    return accountSchema.parse(account);
  }
}

const sessionToken = (request: Request) => readCookie(request.headers.cookie, SESSION_COOKIE);

/** Adresse du client, pour la limite de tentatives. Derrière un proxy, voir `trust proxy`. */
const clientIp = (request: Request) => request.ip ?? request.socket.remoteAddress ?? "inconnue";
