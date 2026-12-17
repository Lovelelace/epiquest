import { HttpException, HttpStatus } from "@nestjs/common";
import type { AttemptVerdict } from "./attempt-limiter.js";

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
