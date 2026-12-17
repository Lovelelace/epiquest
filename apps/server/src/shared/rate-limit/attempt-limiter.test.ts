import { describe, expect, it } from "vitest";
import { AttemptLimiter } from "./attempt-limiter.js";

const limiterAt = (clock: { now: number }) =>
  new AttemptLimiter({ max: 2, windowMs: 1000 }, () => clock.now);

describe("AttemptLimiter", () => {
  it("allows `max` attempts, then refuses with the remaining time", () => {
    const clock = { now: 0 };
    const limiter = limiterAt(clock);
    expect(limiter.hit("ip")).toEqual({ allowed: true });
    expect(limiter.hit("ip")).toEqual({ allowed: true });
    clock.now = 400;
    expect(limiter.hit("ip")).toEqual({ allowed: false, retryAfterMs: 600 });
  });

  it("counts each key separately", () => {
    const limiter = limiterAt({ now: 0 });
    limiter.hit("a");
    limiter.hit("a");
    expect(limiter.hit("b")).toEqual({ allowed: true });
  });

  it("starts over at the end of the window", () => {
    const clock = { now: 0 };
    const limiter = limiterAt(clock);
    limiter.hit("ip");
    limiter.hit("ip");
    clock.now = 1000;
    expect(limiter.hit("ip")).toEqual({ allowed: true });
  });

  it("forgets a key that was reset", () => {
    const limiter = limiterAt({ now: 0 });
    limiter.hit("ip");
    limiter.hit("ip");
    limiter.reset("ip");
    expect(limiter.hit("ip")).toEqual({ allowed: true });
  });

  it("peeks without counting an attempt", () => {
    const clock = { now: 0 };
    const limiter = limiterAt(clock);
    expect(limiter.peek("ip")).toEqual({ allowed: true });
    limiter.hit("ip");
    expect(limiter.peek("ip")).toEqual({ allowed: true });
    limiter.hit("ip");
    clock.now = 250;
    expect(limiter.peek("ip")).toEqual({ allowed: false, retryAfterMs: 750 });
    clock.now = 1000;
    expect(limiter.peek("ip")).toEqual({ allowed: true });
  });
});
