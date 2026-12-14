import {
  ConflictException,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from "@nestjs/common";
import type { AttemptVerdict } from "./attempt-limiter.js";

/** Same response whether or not the address exists: it does not reveal who has an account. */
export const invalidCredentials = () =>
  new UnauthorizedException({
    code: "INVALID_CREDENTIALS",
    message: "Incorrect email address or password.",
  });

export const unauthenticated = () =>
  new UnauthorizedException({ code: "UNAUTHENTICATED", message: "You are not signed in." });

export const emailTaken = () =>
  new ConflictException({
    code: "EMAIL_TAKEN",
    message: "An account already exists with this email address.",
  });

/** Too many attempts: `retryAfterSeconds` also feeds the `Retry-After` header. */
export class TooManyAttemptsException extends HttpException {
  constructor(readonly retryAfterSeconds: number) {
    super(
      {
        code: "TOO_MANY_ATTEMPTS",
        message: "Too many attempts. Try again in a few minutes.",
        details: { retryAfterSeconds },
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

/** Rejects the attempt if any verdict refuses it, with the longest wait. */
export function rejectIfLimited(...verdicts: AttemptVerdict[]): void {
  const waits = verdicts.flatMap((verdict) => (verdict.allowed ? [] : [verdict.retryAfterMs]));
  if (waits.length > 0) throw new TooManyAttemptsException(Math.ceil(Math.max(...waits) / 1000));
}
