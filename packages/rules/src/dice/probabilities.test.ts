import { describe, expect, it } from "vitest";
import { DiceEvaluationError } from "./errors.js";
import { parseDiceExpression } from "./parser.js";
import { diceProbabilities, probabilityAtLeast, type DiceProbabilities } from "./probabilities.js";
import { exhaustiveDistribution } from "./test-helpers.js";

const probabilities = (input: string, maxOperations?: number): DiceProbabilities =>
  diceProbabilities(
    parseDiceExpression(input),
    maxOperations === undefined ? {} : { maxOperations },
  );

/** Probability of a specific value (0 if it is impossible). */
const chanceOf = (result: DiceProbabilities, value: number): number =>
  result.distribution.find((entry) => entry.value === value)?.probability ?? 0;

const totalProbability = (result: DiceProbabilities): number =>
  result.distribution.reduce((sum, entry) => sum + entry.probability, 0);

/**
 * Compares the exact computation with the enumeration of every possible dice sequence. The
 * enumeration gives probabilities over all rolls; the computation, among successful rolls.
 */
function expectSameAsExhaustive(input: string): void {
  const computed = probabilities(input);
  const reference = exhaustiveDistribution(parseDiceExpression(input));
  const success = 1 - reference.failureProbability;
  expect(computed.exact).toBe(true);
  expect(computed.failureProbability).toBeCloseTo(reference.failureProbability, 12);
  expect(computed.distribution.map((entry) => entry.value)).toEqual(
    reference.distribution.map((entry) => entry.value),
  );
  computed.distribution.forEach((entry, index) => {
    const expected = (reference.distribution[index]?.probability ?? -1) / success;
    expect(entry.probability).toBeCloseTo(expected, 12);
  });
}

describe("diceProbabilities", () => {
  describe("known values", () => {
    it("gives a constant with certainty", () => {
      expect(probabilities("5")).toEqual({
        min: 5,
        max: 5,
        mean: 5,
        distribution: [{ value: 5, probability: 1 }],
        failureProbability: 0,
        exact: true,
      });
    });

    it("spreads the faces of a die evenly", () => {
      const result = probabilities("1d6");
      expect(result.distribution).toHaveLength(6);
      result.distribution.forEach((entry) => expect(entry.probability).toBeCloseTo(1 / 6, 15));
      expect(result.mean).toBeCloseTo(3.5, 12);
    });

    it("gives the triangular distribution of 2d6", () => {
      const result = probabilities("2d6");
      expect(result.min).toBe(2);
      expect(result.max).toBe(12);
      expect(result.mean).toBeCloseTo(7, 12);
      expect(chanceOf(result, 7)).toBeCloseTo(6 / 36, 15);
      expect(chanceOf(result, 2)).toBeCloseTo(1 / 36, 15);
      expect(chanceOf(result, 12)).toBeCloseTo(1 / 36, 15);
    });

    it("gives the probability of 10 on 3d6", () => {
      expect(chanceOf(probabilities("3d6"), 10)).toBeCloseTo(27 / 216, 15);
    });

    it("shifts the distribution by a constant", () => {
      const result = probabilities("1d20 + 5");
      expect([result.min, result.max]).toEqual([6, 25]);
      expect(result.mean).toBeCloseTo(15.5, 12);
    });

    it("handles dice subtraction", () => {
      const result = probabilities("1d6 - 1d6");
      expect([result.min, result.max]).toEqual([-5, 5]);
      expect(result.mean).toBeCloseTo(0, 12);
      expect(chanceOf(result, 0)).toBeCloseTo(6 / 36, 15);
    });

    it("handles unary minus", () => {
      const result = probabilities("-1d4");
      expect(result.distribution.map((entry) => entry.value)).toEqual([-4, -3, -2, -1]);
      expect(result.mean).toBeCloseTo(-2.5, 12);
    });
  });

  describe("properties", () => {
    it.each(["1d20", "2d6+3", "4d8-1d4", "-(2d6+1)", "20d100"])(
      'gives a distribution summing to 1 for "%s"',
      (input) => {
        expect(totalProbability(probabilities(input))).toBeCloseTo(1, 10);
      },
    );

    it("computes 100d100 without approximation", () => {
      const result = probabilities("100d100");
      expect(result.exact).toBe(true);
      expect([result.min, result.max]).toEqual([100, 10_000]);
      expect(result.mean).toBeCloseTo(5050, 6);
      expect(chanceOf(result, 100)).toBeCloseTo(100 ** -100, 200);
    });

    it("keeps the true minimum and maximum, even when their probability is too small", () => {
      // 300 only happens with 300 dice on 1: probability 20^-300, about 10^-390
      const result = probabilities("100d20 + 100d20 + 100d20");
      expect([result.min, result.max]).toEqual([300, 6000]);
      expect(result.distribution.length).toBeLessThan(result.max - result.min + 1);
      expect(result.mean).toBeCloseTo(3150, 6);
    });

    it("sorts results from smallest to largest", () => {
      const values = probabilities("2d6 - 1d8").distribution.map((entry) => entry.value);
      expect(values).toEqual([...values].sort((a, b) => a - b));
    });
  });

  describe("comparison with the enumeration of every possible roll", () => {
    it.each(["2d4+1d6-2", "1d8-1d4", "-1d6+3", "3d4", "(1d4+1)-(1d6-2)", "d20+d4"])(
      '"%s" gives the same distribution',
      (input) => {
        expectSameAsExhaustive(input);
      },
    );
  });

  describe("reroll once (ro)", () => {
    it("makes rerolled faces less likely", () => {
      // 1 only appears after a reroll: 1/6 × 1/6; 6 appears on the first roll or on the reroll
      const result = probabilities("1d6ro1");
      expect(chanceOf(result, 1)).toBeCloseTo(1 / 36, 15);
      expect(chanceOf(result, 6)).toBeCloseTo(1 / 6 + 1 / 36, 15);
      expect(totalProbability(result)).toBeCloseTo(1, 12);
    });

    it("increases the average of the two-handed weapon", () => {
      // 2d6ro2: 8.33 on average, versus 7 without reroll
      expect(probabilities("2d6ro2").mean).toBeCloseTo(50 / 6, 12);
    });

    it("keeps every possible value", () => {
      expect(probabilities("1d20ro1").distribution).toHaveLength(20);
    });
  });

  describe("keeping dice (kh, kl)", () => {
    it("gives the known mean of 4d6kh3", () => {
      const result = probabilities("4d6kh3");
      expect([result.min, result.max]).toEqual([3, 18]);
      expect(result.mean).toBeCloseTo(15_869 / 1296, 12);
      expect(chanceOf(result, 18)).toBeCloseTo(21 / 1296, 15);
    });

    it("gives the means of advantage and disadvantage", () => {
      expect(probabilities("2d20kh1").mean).toBeCloseTo(13.825, 12);
      expect(probabilities("2d20kl1").mean).toBeCloseTo(7.175, 12);
      // rolling a 20 with advantage: 1 - (19/20)²
      expect(chanceOf(probabilities("2d20kh1"), 20)).toBeCloseTo(39 / 400, 15);
    });

    it("gives the same distribution as without a modifier when all dice are kept", () => {
      const kept = probabilities("3d6kh3");
      const plain = probabilities("3d6");
      expect(kept.distribution.map((entry) => entry.value)).toEqual(
        plain.distribution.map((entry) => entry.value),
      );
      kept.distribution.forEach((entry, index) => {
        expect(entry.probability).toBeCloseTo(plain.distribution[index]?.probability ?? -1, 14);
      });
    });

    it.each(["4d6kh3", "10d20kh1", "20d10kl5", "50d6kh25"])(
      'gives a distribution summing to 1 for "%s"',
      (input) => {
        expect(totalProbability(probabilities(input))).toBeCloseTo(1, 10);
      },
    );
  });

  describe("comparison with the enumeration, including modifiers", () => {
    it.each([
      "4d6kh3",
      "3d6kl2",
      "2d20kh1",
      "2d20kl1+5",
      "1d20ro1",
      "2d6ro2",
      "3d4ro1",
      "2d6ro1kh1",
      "3d4ro2kl1+2",
      "4d4kh2-1d6ro1",
      "-(3d6kh2)",
    ])('"%s" gives the same distribution', (input) => {
      expectSameAsExhaustive(input);
    });
  });

  describe("multiplication and division", () => {
    it("multiplies each result", () => {
      const result = probabilities("2d6*2");
      expect([result.min, result.max]).toEqual([4, 24]);
      expect(result.mean).toBeCloseTo(14, 12);
      expect(chanceOf(result, 14)).toBeCloseTo(6 / 36, 15);
      expect(chanceOf(result, 13)).toBe(0);
    });

    it("rounds division down", () => {
      // 1 → 0; 2, 3 → 1; 4, 5 → 2; 6 → 3
      const result = probabilities("1d6/2");
      expect(result.distribution).toEqual([
        { value: 0, probability: expect.closeTo(1 / 6, 15) as number },
        { value: 1, probability: expect.closeTo(2 / 6, 15) as number },
        { value: 2, probability: expect.closeTo(2 / 6, 15) as number },
        { value: 3, probability: expect.closeTo(1 / 6, 15) as number },
      ]);
    });

    it("also rounds negative results down", () => {
      // -4/2 = -2; -3/2 → -2; -2/2 = -1; -1/2 → -1
      const result = probabilities("(1d4-5)/2");
      expect(result.distribution.map((entry) => entry.value)).toEqual([-2, -1]);
      expect(chanceOf(result, -2)).toBeCloseTo(0.5, 15);
    });

    it("keeps the true minimum and maximum of a product", () => {
      expect([probabilities("(1d6-3)*(1d6-3)").min, probabilities("(1d6-3)*(1d6-3)").max]).toEqual([
        -6, 9,
      ]);
    });
  });

  describe("possible division by zero", () => {
    it("gives the failure probability separately, and the distribution of successful rolls", () => {
      // 1d4 - 1 is 0 one time in 4; otherwise 10 / 1, 10 / 2 or 10 / 3
      const result = probabilities("10/(1d4-1)");
      expect(result.failureProbability).toBeCloseTo(0.25, 15);
      expect(result.distribution.map((entry) => entry.value)).toEqual([3, 5, 10]);
      result.distribution.forEach((entry) => expect(entry.probability).toBeCloseTo(1 / 3, 15));
      expect(result.mean).toBeCloseTo(6, 12);
      expect(totalProbability(result)).toBeCloseTo(1, 12);
    });

    it("accumulates failures from several divisions", () => {
      // each divisor is 0 one time in 4: the roll succeeds (3/4)² = 9/16 of the time
      expect(probabilities("6/(1d4-1) + 6/(1d4-1)").failureProbability).toBeCloseTo(7 / 16, 15);
    });

    it.each([
      ["1d6/0", { start: 4, end: 5 }],
      ["1d6/(1-1)", { start: 4, end: 9 }],
    ])('throws DIVISION_BY_ZERO when "%s" always fails', (input, span) => {
      let caught: unknown;
      try {
        probabilities(input);
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(DiceEvaluationError);
      expect((caught as DiceEvaluationError).code).toBe("DIVISION_BY_ZERO");
      expect((caught as DiceEvaluationError).span).toEqual(span);
    });
  });

  describe("comparison with the enumeration, including multiplication and division", () => {
    it.each([
      "1d6*1d6",
      "1d4*1d4-1d6",
      "(1d6+1)/1d4",
      "1d6/(1d4-2)",
      "(1d6-3)*(1d6-3)",
      "-(1d8)/3",
      "2d4kh1*(1d4-2)",
      "12/(1d4ro1-2)",
    ])('"%s" gives the same distribution and the same failure probability', (input) => {
      expectSameAsExhaustive(input);
    });
  });

  describe("computation time guard", () => {
    it("computes common rolls exactly", () => {
      for (const input of ["1d20+5", "2d20kh1", "4d6kh3", "2d6ro2+3", "1d100*1d100"]) {
        expect(probabilities(input).exact).toBe(true);
      }
    });

    // Each case exceeds the budget at the cost estimate, before any exact computation.
    it.each(["100d100kh50", "(10d100)*(10d100)*(10d100)", "20d100*1000"])(
      'switches to a simulation for "%s"',
      (input) => {
        expect(probabilities(input).exact).toBe(false);
      },
    );

    it("gives a simulation close to the exact computation", () => {
      const exact = probabilities("3d6");
      const simulated = probabilities("3d6", 0);
      expect(simulated.exact).toBe(false);
      expect(simulated.mean).toBeCloseTo(exact.mean, 1);
      expect(chanceOf(simulated, 10)).toBeCloseTo(chanceOf(exact, 10), 2);
    });

    it("always gives the same simulation for the same expression", () => {
      expect(probabilities("4d6kh3", 0)).toEqual(probabilities("4d6kh3", 0));
    });

    it("also estimates the failure probability", () => {
      const simulated = probabilities("10/(1d4-1)", 0);
      expect(simulated.exact).toBe(false);
      expect(simulated.failureProbability).toBeCloseTo(0.25, 2);
    });
  });
});

describe("probabilityAtLeast", () => {
  const atLeast = (input: string, target: number, maxOperations?: number): number =>
    probabilityAtLeast(probabilities(input, maxOperations), target);

  it.each([
    ["1d20", 11, 0.5],
    ["1d20", 20, 0.05],
    ["1d20", 1, 1],
    ["1d20", -5, 1],
    ["1d20", 21, 0],
    ["1d20+5", 15, 11 / 20],
    ["2d6", 7, 21 / 36],
    ["2d20kh1", 11, 0.75],
    ["2d20kl1", 11, 0.25],
    ["4d6kh3", 18, 21 / 1296],
  ])('"%s" reaches %i with a probability of %f', (input, target, expected) => {
    expect(atLeast(input, target)).toBeCloseTo(expected, 12);
  });

  it("counts failed rolls as not reaching the value", () => {
    // 3, 5 or 10 among the 75% of successful rolls: 5 or more in 2 cases out of 3
    expect(atLeast("10/(1d4-1)", 5)).toBeCloseTo(0.5, 12);
    expect(atLeast("10/(1d4-1)", 0)).toBeCloseTo(0.75, 12);
  });

  it("gives a close estimate with a simulation", () => {
    expect(atLeast("2d20kh1", 11, 0)).toBeCloseTo(0.75, 2);
  });
});
