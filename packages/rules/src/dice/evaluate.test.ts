import { describe, expect, it } from "vitest";
import { DiceEvaluationError } from "./errors.js";
import { evaluateDiceExpression, type DiceEvaluation } from "./evaluate.js";
import { parseDiceExpression } from "./parser.js";
import { createSeededRandom, createSequenceRandom } from "./random.js";

/** Evaluates an expression with scripted dice: `roll("2d6+3", 3, 5)`. */
const roll = (input: string, ...values: number[]): DiceEvaluation =>
  evaluateDiceExpression(parseDiceExpression(input), createSequenceRandom(values));

const total = (input: string, ...values: number[]): number => roll(input, ...values).total;

/** Runs the evaluation and returns the thrown error, to check its code and position. */
function evaluationErrorOf(input: string, ...values: number[]): DiceEvaluationError {
  try {
    roll(input, ...values);
  } catch (error) {
    if (error instanceof DiceEvaluationError) {
      return error;
    }
    throw error;
  }
  throw new Error(`No error thrown for "${input}"`);
}

describe("evaluateDiceExpression", () => {
  describe("total", () => {
    it.each([
      ["3", [], 3],
      ["2d6+3", [3, 5], 11],
      ["1d20-1", [1], 0],
      ["1d8+1d6", [8, 1], 9],
      ["1d4+2*3", [4], 10],
      ["(1d6+2)*2", [5], 14],
      ["-1d4+10", [3], 7],
      ["-(1d6+2)", [1], -3],
      ["4d6*100", [1, 2, 3, 4], 1000],
      ["10-2-3", [], 5],
    ])('"%s" with dice %j totals %i', (input, values, expected) => {
      expect(total(input, ...values)).toBe(expected);
    });
  });

  describe("division", () => {
    it.each([
      ["7/2", [], 3],
      ["8/2", [], 4],
      ["1d6/2", [5], 2],
      ["1d6/2", [1], 0],
      ["-7/2", [], -4],
      ["(1d4-5)/2", [2], -2],
      ["8/2/2", [], 2],
    ])('rounds "%s" with dice %j down: %i', (input, values, expected) => {
      expect(total(input, ...values)).toBe(expected);
    });

    it("reports a division by zero on a constant", () => {
      const error = evaluationErrorOf("1d6/0", 4);
      expect(error.code).toBe("DIVISION_BY_ZERO");
      expect(error.span).toEqual({ start: 4, end: 5 });
      expect(error.details).toEqual({ divisor: "0", position: 5 });
      expect(error.message).toBe('Division by zero: the divisor "0" is 0 (position 5).');
    });

    it("reports a division by zero on a subexpression", () => {
      const error = evaluationErrorOf("1d6/(1-1)", 4);
      expect(error.code).toBe("DIVISION_BY_ZERO");
      expect(error.span).toEqual({ start: 4, end: 9 });
      expect(error.details.divisor).toBe("1 - 1");
    });

    it("reports a division by zero that depends on the dice", () => {
      // 1d4 - 1 is 0 when the die lands on 1
      expect(evaluationErrorOf("10/(1d4-1)", 1).code).toBe("DIVISION_BY_ZERO");
      expect(total("10/(1d4-1)", 3)).toBe(5);
    });

    it("throws a DiceEvaluationError, which is still an Error", () => {
      const error = evaluationErrorOf("1/0");
      expect(error).toBeInstanceOf(Error);
      expect(error.name).toBe("DiceEvaluationError");
    });
  });

  describe("zero", () => {
    it.each(["0*(-1)", "-(0)", "0/(-2)", "-(1d4-1)"])('gives 0 and never -0 for "%s"', (input) => {
      expect(Object.is(total(input, 1), 0)).toBe(true);
    });
  });

  describe("group details", () => {
    it("gives the dice, the subtotal and the position of each group", () => {
      expect(roll("2d6 + 1d20", 3, 5, 17).groups).toEqual([
        {
          count: 2,
          sides: 6,
          rolls: [3, 5],
          rerolledFrom: [null, null],
          kept: [true, true],
          subtotal: 8,
          span: { start: 0, end: 3 },
        },
        {
          count: 1,
          sides: 20,
          rolls: [17],
          rerolledFrom: [null],
          kept: [true],
          subtotal: 17,
          span: { start: 6, end: 10 },
        },
      ]);
    });

    it("rolls dice in text order, even when precedence differs", () => {
      // 1d4 is computed after 1d6 * 2, but it is written first: it is rolled first
      const { groups } = roll("1d4 + 1d6 * 2", 2, 6);
      expect(groups.map((group) => group.sides)).toEqual([4, 6]);
      expect(groups.map((group) => group.rolls)).toEqual([[2], [6]]);
    });

    it("returns no group for an expression without dice", () => {
      expect(roll("3+4").groups).toEqual([]);
    });
  });

  describe("rolling", () => {
    it("gives the same result with the same seed", () => {
      const tree = parseDiceExpression("10d20 + 4d6");
      const first = evaluateDiceExpression(tree, createSeededRandom(7));
      const second = evaluateDiceExpression(tree, createSeededRandom(7));
      expect(first).toEqual(second);
    });

    it("stays within bounds for 100d100", () => {
      const { total: value, groups } = evaluateDiceExpression(
        parseDiceExpression("100d100"),
        createSeededRandom(1),
      );
      expect(groups[0]?.rolls).toHaveLength(100);
      expect(value).toBeGreaterThanOrEqual(100);
      expect(value).toBeLessThanOrEqual(10_000);
    });

    it.each([0, 7, 2.5])("rejects an impossible roll (%s on a d6)", (value) => {
      const tree = parseDiceExpression("1d6");
      expect(() => evaluateDiceExpression(tree, () => value)).toThrow(RangeError);
    });
  });
  describe("keeping dice (kh, kl)", () => {
    it.each([
      ["4d6kh3", [6, 1, 5, 4], 15, [true, false, true, true]],
      ["2d20kh1", [7, 18], 18, [false, true]],
      ["2d20kl1", [7, 18], 7, [true, false]],
      ["2d20kh", [12, 3], 12, [true, false]],
      ["3d6kl2", [6, 2, 4], 6, [false, true, true]],
      ["2d6kh2", [3, 5], 8, [true, true]],
    ])('"%s" with dice %j totals %i', (input, values, expected, kept) => {
      const { total: value, groups } = roll(input, ...values);
      expect(value).toBe(expected);
      expect(groups[0]?.kept).toEqual(kept);
    });

    it("keeps the die rolled first on equal values", () => {
      expect(roll("3d6kh1", 5, 5, 2).groups[0]?.kept).toEqual([true, false, false]);
      expect(roll("3d6kl2", 4, 1, 4).groups[0]?.kept).toEqual([true, true, false]);
    });

    it("keeps the rolled dice in roll order", () => {
      expect(roll("4d6kh3", 6, 1, 5, 4).groups[0]?.rolls).toEqual([6, 1, 5, 4]);
    });

    it("uses the group subtotal in the rest of the expression", () => {
      expect(total("1d20kh1 + 5", 12)).toBe(17);
      expect(total("2d20kh1 + 5", 3, 14)).toBe(19);
    });
  });
  describe("reroll once (ro)", () => {
    it("rerolls each low die once and keeps the new value", () => {
      // 1 → rerolled into 5; 4 → kept; 2 → rerolled into 3
      const { total: value, groups } = roll("3d6ro2", 1, 5, 4, 2, 3);
      expect(value).toBe(12);
      expect(groups[0]?.rolls).toEqual([5, 4, 3]);
      expect(groups[0]?.rerolledFrom).toEqual([1, null, 2]);
    });

    it("keeps the reroll even if it is just as low", () => {
      const { total: value, groups } = roll("1d20ro1", 1, 1);
      expect(value).toBe(1);
      expect(groups[0]?.rerolledFrom).toEqual([1]);
    });

    it("does not reroll dice above the threshold", () => {
      expect(roll("2d6ro2", 3, 6).groups[0]?.rerolledFrom).toEqual([null, null]);
    });

    it("rerolls before keeping dice (advantage with Lucky)", () => {
      // 1 → rerolled into 15; 9 → kept; the highest final value is kept: 15
      const { total: value, groups } = roll("2d20ro1kh1", 1, 15, 9);
      expect(value).toBe(15);
      expect(groups[0]?.rolls).toEqual([15, 9]);
      expect(groups[0]?.kept).toEqual([true, false]);
    });

    it("rerolls each die right after it is rolled", () => {
      // call order: die 1, its reroll, die 2
      const calls: number[] = [];
      const values = [1, 4, 6];
      const tree = parseDiceExpression("2d6ro1");
      evaluateDiceExpression(tree, (sides) => {
        calls.push(sides);
        return values[calls.length - 1] ?? 1;
      });
      expect(calls).toHaveLength(3);
      expect(roll("2d6ro1", 1, 4, 6).groups[0]?.rolls).toEqual([4, 6]);
    });
  });
});
