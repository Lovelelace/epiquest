import { describe, expect, it } from "vitest";
import { averageHitDieGain, hitPointMaximum } from "./hit-points.js";

describe("averageHitDieGain", () => {
  it.each([
    [6, 4],
    [8, 5],
    [10, 6],
    [12, 7],
  ])("d%i → %i", (die, expected) => {
    expect(averageHitDieGain(die)).toBe(expected);
  });
});

describe("hitPointMaximum", () => {
  const input = { level: 1, hitDie: 10, constitutionModifier: 2, gains: [], bonusPerLevel: 0 };

  it("gives the maximum hit die plus Constitution at level 1", () => {
    expect(hitPointMaximum(input)).toBe(12);
  });

  it("adds each gain and Constitution at each level", () => {
    expect(hitPointMaximum({ ...input, level: 3, gains: [6, 4] })).toBe(26);
  });

  it("adds the species bonus at each level (Dwarven Toughness)", () => {
    expect(hitPointMaximum({ ...input, level: 2, gains: [6], bonusPerLevel: 1 })).toBe(22);
  });

  it("subtracts negative Constitution at each level", () => {
    expect(
      hitPointMaximum({ ...input, hitDie: 6, constitutionModifier: -1, level: 2, gains: [4] }),
    ).toBe(8);
  });

  it("rejects a number of gains that does not match the level", () => {
    expect(() => hitPointMaximum({ ...input, level: 2 })).toThrow(RangeError);
  });

  it.each([0, 11, 2.5])("rejects a gain of %s", (gain) => {
    expect(() => hitPointMaximum({ ...input, level: 2, gains: [gain] })).toThrow(RangeError);
  });
});
