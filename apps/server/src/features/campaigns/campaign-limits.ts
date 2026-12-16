import { AttemptLimiter } from "../../shared/rate-limit/attempt-limiter.js";

const MINUTE = 60 * 1000;

/**
 * Limits on wrong invite codes (SEC-06), so that nobody finds a game by trying codes. Only wrong
 * codes count: opening a valid invitation several times is never limited.
 */
export interface CampaignLimiters {
  /** Wrong codes per IP address, with or without a session. */
  wrongCodePerIp: AttemptLimiter;
  /** Wrong codes per signed-in account, whatever its address. */
  wrongCodePerUser: AttemptLimiter;
}

/** Injection token for the limiters, replaced in tests to choose the clock. */
export const CAMPAIGN_LIMITERS = Symbol("CAMPAIGN_LIMITERS");

export function createCampaignLimiters(now: () => number = Date.now): CampaignLimiters {
  return {
    wrongCodePerIp: new AttemptLimiter({ max: 10, windowMs: 15 * MINUTE }, now),
    wrongCodePerUser: new AttemptLimiter({ max: 5, windowMs: 15 * MINUTE }, now),
  };
}
