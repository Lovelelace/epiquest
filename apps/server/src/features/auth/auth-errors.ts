import {
  ConflictException,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from "@nestjs/common";
import type { AttemptVerdict } from "./attempt-limiter.js";

/** Même réponse que l'adresse existe ou non : elle ne révèle pas qui a un compte. */
export const invalidCredentials = () =>
  new UnauthorizedException({
    code: "INVALID_CREDENTIALS",
    message: "Adresse e-mail ou mot de passe incorrect.",
  });

export const unauthenticated = () =>
  new UnauthorizedException({ code: "UNAUTHENTICATED", message: "Vous n'êtes pas connecté." });

export const emailTaken = () =>
  new ConflictException({
    code: "EMAIL_TAKEN",
    message: "Un compte existe déjà avec cette adresse e-mail.",
  });

/** Trop de tentatives : `retryAfterSeconds` sert aussi à l'en-tête `Retry-After`. */
export class TooManyAttemptsException extends HttpException {
  constructor(readonly retryAfterSeconds: number) {
    super(
      {
        code: "TOO_MANY_ATTEMPTS",
        message: "Trop de tentatives. Réessayez dans quelques minutes.",
        details: { retryAfterSeconds },
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

/** Refuse la tentative si l'un des verdicts la refuse, avec l'attente la plus longue. */
export function rejectIfLimited(...verdicts: AttemptVerdict[]): void {
  const waits = verdicts.flatMap((verdict) => (verdict.allowed ? [] : [verdict.retryAfterMs]));
  if (waits.length > 0) throw new TooManyAttemptsException(Math.ceil(Math.max(...waits) / 1000));
}
