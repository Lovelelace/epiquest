import { describe, expect, it } from "vitest";
import { DIE_SIZES } from "./limits.js";
import { createSeededRandom, createSequenceRandom, type RollDie } from "./random.js";

/** Lance `count` dés à `sides` faces et compte les occurrences de chaque face. */
function histogram(random: RollDie, sides: number, count: number): number[] {
  const counts = Array.from({ length: sides }, () => 0);
  for (let i = 0; i < count; i += 1) {
    const value = random(sides);
    counts[value - 1] = (counts[value - 1] ?? 0) + 1;
  }
  return counts;
}

/** Statistique du khi-deux d'un histogramme par rapport à une répartition uniforme. */
function chiSquare(counts: number[]): number {
  const total = counts.reduce((sum, count) => sum + count, 0);
  const expected = total / counts.length;
  return counts.reduce((sum, count) => sum + (count - expected) ** 2 / expected, 0);
}

describe("createSeededRandom", () => {
  it("donne la même suite pour la même graine", () => {
    const first = createSeededRandom(42);
    const second = createSeededRandom(42);
    const rolls = (random: RollDie) => Array.from({ length: 20 }, () => random(20));
    expect(rolls(first)).toEqual(rolls(second));
  });

  it("donne des suites différentes pour des graines différentes", () => {
    const rolls = (seed: number) => {
      const random = createSeededRandom(seed);
      return Array.from({ length: 20 }, () => random(20));
    };
    expect(rolls(1)).not.toEqual(rolls(2));
  });

  it.each(DIE_SIZES)("reste entre 1 et %i, en entiers", (sides) => {
    const random = createSeededRandom(7);
    for (let i = 0; i < 10_000; i += 1) {
      const value = random(sides);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(sides);
    }
  });

  it("finit par sortir chaque face", () => {
    const counts = histogram(createSeededRandom(3), 100, 10_000);
    expect(counts.every((count) => count > 0)).toBe(true);
  });

  // Test statistique (TEST-12). La graine est fixe : le test est déterministe.
  // Seuils du khi-deux pour un risque de 0,1 % : 20,52 pour 5 degrés de liberté (d6),
  // 43,82 pour 19 degrés de liberté (d20).
  it.each([
    [6, 20.52],
    [20, 43.82],
  ])("répartit les faces d'un d%i de façon uniforme", (sides, threshold) => {
    const counts = histogram(createSeededRandom(2026), sides, sides * 10_000);
    expect(chiSquare(counts)).toBeLessThan(threshold);
  });
});

describe("createSequenceRandom", () => {
  it("renvoie les valeurs données, dans l'ordre", () => {
    const random = createSequenceRandom([3, 5, 20]);
    expect([random(6), random(6), random(20)]).toEqual([3, 5, 20]);
  });

  it("signale qu'elle est épuisée", () => {
    const random = createSequenceRandom([1]);
    random(6);
    expect(() => random(6)).toThrow("Source scriptée épuisée : 1 valeurs déjà utilisées.");
  });

  it.each([0, 7, 2.5])("refuse la valeur impossible %s pour un d6", (value) => {
    const random = createSequenceRandom([value]);
    expect(() => random(6)).toThrow(/Valeur scriptée impossible/);
  });
});
