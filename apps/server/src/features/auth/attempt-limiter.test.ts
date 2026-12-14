import { describe, expect, it } from "vitest";
import { AttemptLimiter } from "./attempt-limiter.js";

const limiterAt = (clock: { now: number }) =>
  new AttemptLimiter({ max: 2, windowMs: 1000 }, () => clock.now);

describe("AttemptLimiter", () => {
  it("permet `max` tentatives, puis refuse avec le temps restant", () => {
    const clock = { now: 0 };
    const limiter = limiterAt(clock);
    expect(limiter.hit("ip")).toEqual({ allowed: true });
    expect(limiter.hit("ip")).toEqual({ allowed: true });
    clock.now = 400;
    expect(limiter.hit("ip")).toEqual({ allowed: false, retryAfterMs: 600 });
  });

  it("compte chaque clé à part", () => {
    const limiter = limiterAt({ now: 0 });
    limiter.hit("a");
    limiter.hit("a");
    expect(limiter.hit("b")).toEqual({ allowed: true });
  });

  it("repart de zéro à la fin de la fenêtre", () => {
    const clock = { now: 0 };
    const limiter = limiterAt(clock);
    limiter.hit("ip");
    limiter.hit("ip");
    clock.now = 1000;
    expect(limiter.hit("ip")).toEqual({ allowed: true });
  });

  it("oublie une clé remise à zéro", () => {
    const limiter = limiterAt({ now: 0 });
    limiter.hit("ip");
    limiter.hit("ip");
    limiter.reset("ip");
    expect(limiter.hit("ip")).toEqual({ allowed: true });
  });
});
