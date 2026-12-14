import { describe, expect, it } from "vitest";
import { DiceSyntaxError } from "../dice/errors.js";
import { rollCheck, rollDamage } from "./checks.js";

const fixed = (...values: number[]) => {
  let index = 0;
  return () => values[index++] ?? 1;
};

describe("rollCheck", () => {
  it("adds the modifier to the d20, in the engine format", () => {
    expect(rollCheck(fixed(14), 3)).toEqual({
      expression: "1d20 + 3",
      total: 17,
      detail: "1d20 [14] + 3 = 17",
      groups: [
        {
          count: 1,
          sides: 20,
          rolls: [14],
          rerolledFrom: [null],
          kept: [true],
          subtotal: 14,
          span: { start: 0, end: 4 },
        },
      ],
    });
  });

  it("writes a negative modifier and omits a zero modifier", () => {
    expect(rollCheck(fixed(5), -1).expression).toBe("1d20 - 1");
    expect(rollCheck(fixed(5), 0).expression).toBe("1d20");
  });

  it("keeps the best of 2d20 with advantage, the worst with disadvantage", () => {
    expect(rollCheck(fixed(4, 17), 2, "advantage")).toMatchObject({
      expression: "2d20kh1 + 2",
      total: 19,
      detail: "2d20kh1 [(4), 17] + 2 = 19",
    });
    expect(rollCheck(fixed(4, 17), 2, "disadvantage")).toMatchObject({
      expression: "2d20kl1 + 2",
      total: 6,
    });
  });

  it("rejects a die outside 1 to 20", () => {
    expect(() => rollCheck(fixed(21), 0)).toThrow(RangeError);
  });
});

describe("rollDamage", () => {
  it("rolls the weapon dice and adds the modifier", () => {
    expect(rollDamage(fixed(3, 5), "2d6", 2)).toMatchObject({
      expression: "2d6 + 2",
      total: 10,
      detail: "2d6 [3, 5] + 2 = 10",
    });
  });

  it("accepts the full engine notation", () => {
    expect(rollDamage(fixed(3, 5, 2), "2d6 + 1d4", 1)).toMatchObject({
      expression: "2d6 + 1d4 + 1",
      total: 11,
    });
  });

  it("does not go below 0 damage, and says so in the detail", () => {
    expect(rollDamage(fixed(1), "1d4", -3)).toMatchObject({
      total: 0,
      detail: "1d4 [1] - 3 = -2, damage reduced to 0",
    });
  });

  it("rejects dice that are not a valid expression", () => {
    expect(() => rollDamage(fixed(1), "2d7", 0)).toThrow(DiceSyntaxError);
  });
});
