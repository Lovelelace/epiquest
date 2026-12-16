/** Rate-limiting rule: at most `max` attempts per window of `windowMs` milliseconds. */
export interface AttemptRule {
  max: number;
  windowMs: number;
}

export type AttemptVerdict = { allowed: true } | { allowed: false; retryAfterMs: number };

interface Window {
  count: number;
  resetAt: number;
}

/**
 * Per-key attempt counter (IP address, email address) over a fixed window (SEC-06).
 * The clock is injected (ARCH-10). The counters live in the memory of this API instance:
 * see the consequences in ADR 0005.
 */
export class AttemptLimiter {
  private readonly windows = new Map<string, Window>();
  private lastSweep = 0;

  constructor(
    private readonly rule: AttemptRule,
    private readonly now: () => number = Date.now,
  ) {}

  /** Counts an attempt for `key` and tells whether it is allowed. */
  hit(key: string): AttemptVerdict {
    const now = this.now();
    this.forgetExpired(now);
    const current = this.windows.get(key);
    if (current === undefined || current.resetAt <= now) {
      this.windows.set(key, { count: 1, resetAt: now + this.rule.windowMs });
      return { allowed: true };
    }
    if (current.count >= this.rule.max)
      return { allowed: false, retryAfterMs: current.resetAt - now };
    current.count += 1;
    return { allowed: true };
  }

  /**
   * Tells whether an attempt for `key` would be allowed, without counting one: for limits that
   * only count failures (wrong invite codes).
   */
  peek(key: string): AttemptVerdict {
    const now = this.now();
    const current = this.windows.get(key);
    if (current === undefined || current.resetAt <= now || current.count < this.rule.max)
      return { allowed: true };
    return { allowed: false, retryAfterMs: current.resetAt - now };
  }

  /** Forgets the attempts for `key`: after a successful sign-in, for example. */
  reset(key: string): void {
    this.windows.delete(key);
  }

  /** Clears finished windows, at most once per window, to bound memory use. */
  private forgetExpired(now: number): void {
    if (now - this.lastSweep < this.rule.windowMs) return;
    this.lastSweep = now;
    for (const [key, window] of this.windows) {
      if (window.resetAt <= now) this.windows.delete(key);
    }
  }
}
