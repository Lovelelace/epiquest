import { AttemptLimiter } from "../../shared/rate-limit/attempt-limiter.js";

const MINUTE = 60 * 1000;

/** Rate limiters for the authentication routes (SEC-06, ADR 0005). */
export interface AuthLimiters {
  /** Sign-ins per email address: slows down password guessing on one account. */
  loginPerEmail: AttemptLimiter;
  /** Sign-ins per IP address: slows down trying one password on many accounts. */
  loginPerIp: AttemptLimiter;
  /** Sign-ups per IP address. */
  registerPerIp: AttemptLimiter;
}

/** Injection token for the limiters, replaced in tests to choose the clock. */
export const AUTH_LIMITERS = Symbol("AUTH_LIMITERS");

export function createAuthLimiters(now: () => number = Date.now): AuthLimiters {
  return {
    loginPerEmail: new AttemptLimiter({ max: 10, windowMs: 15 * MINUTE }, now),
    loginPerIp: new AttemptLimiter({ max: 30, windowMs: 15 * MINUTE }, now),
    registerPerIp: new AttemptLimiter({ max: 5, windowMs: 60 * MINUTE }, now),
  };
}
