import { describe, expect, it } from "vitest";
import { DIE_SIZES } from "./limits.js";
import { createSeededRandom, createSequenceRandom, type RollDie } from "./random.js";

/** Rolls `count` dice with `sides` faces and counts the occurrences of each face. */
function histogram(random: RollDie, sides: number, count: number): number[] {
  const counts = Array.from({ length: sides }, () => 0);
  for (let i = 0; i < count; i += 1) {
    const value = random(sides);
    counts[value - 1] = (counts[value - 1] ?? 0) + 1;
  }
  return counts;
}

/** Chi-squared statistic of a histogram against a uniform distribution. */
function chiSquare(counts: number[]): number {
  const total = counts.reduce((sum, count) => sum + count, 0);
  const expected = total / counts.length;
  return counts.reduce((sum, count) => sum + (count - expected) ** 2 / expected, 0);
}

describe("createSeededRandom", () => {
  it("gives the same sequence for the same seed", () => {
    const first = createSeededRandom(42);
    const second = createSeededRandom(42);
    const rolls = (random: RollDie) => Array.from({ length: 20 }, () => random(20));
    expect(rolls(first)).toEqual(rolls(second));
  });

  it("gives different sequences for different seeds", () => {
    const rolls = (seed: number) => {
      const random = createSeededRandom(seed);
      return Array.from({ length: 20 }, () => random(20));
    };
    expect(rolls(1)).not.toEqual(rolls(2));
  });

  it.each(DIE_SIZES)("stays between 1 and %i, as integers", (sides) => {
    const random = createSeededRandom(7);
    for (let i = 0; i < 10_000; i += 1) {
      const value = random(sides);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(sides);
    }
  });

  it("eventually rolls every face", () => {
    const counts = histogram(createSeededRandom(3), 100, 10_000);
    expect(counts.every((count) => count > 0)).toBe(true);
  });

  // Statistical test (TEST-12). The seed is fixed: the test is deterministic.
  // Chi-squared thresholds at a 0.1% risk: 20.52 for 5 degrees of freedom (d6),
  // 43.82 for 19 degrees of freedom (d20).
  it.each([
    [6, 20.52],
    [20, 43.82],
  ])("distributes the faces of a d%i uniformly", (sides, threshold) => {
    const counts = histogram(createSeededRandom(2026), sides, sides * 10_000);
    expect(chiSquare(counts)).toBeLessThan(threshold);
  });
});

describe("createSequenceRandom", () => {
  it("returns the given values, in order", () => {
    const random = createSequenceRandom([3, 5, 20]);
    expect([random(6), random(6), random(20)]).toEqual([3, 5, 20]);
  });

  it("reports when it is exhausted", () => {
    const random = createSequenceRandom([1]);
    random(6);
    expect(() => random(6)).toThrow("Scripted source exhausted: 1 values already used.");
  });

  it.each([0, 7, 2.5])("rejects the impossible value %s for a d6", (value) => {
    const random = createSequenceRandom([value]);
    expect(() => random(6)).toThrow(/Impossible scripted value/);
  });
});
