import { describe, expect, it } from "vitest";
import { paletteSetupFor } from "./palette-setup.js";
import { EMPTY_POOL, buildExpression } from "./palette.js";

describe("paletteSetupFor", () => {
  it("rebuilds the dice and bonus of a palette roll", () => {
    expect(paletteSetupFor("2d6 + 1d20 + 1d100 + 3")).toEqual({
      pool: { ...EMPTY_POOL, 6: 2, 20: 1, 100: 1 },
      bonus: 3,
      mode: "normal",
    });
  });

  it("rebuilds advantage and disadvantage", () => {
    expect(paletteSetupFor("2d20kh1 + 5")).toEqual({
      pool: { ...EMPTY_POOL, 20: 1 },
      bonus: 5,
      mode: "advantage",
    });
    expect(paletteSetupFor("1d4 + 2d20kl1")?.mode).toBe("disadvantage");
  });

  it("adds up groups of the same die and constants", () => {
    expect(paletteSetupFor("1d6 + 2 + 2d6 - 5")).toEqual({
      pool: { ...EMPTY_POOL, 6: 3 },
      bonus: -3,
      mode: "normal",
    });
    expect(paletteSetupFor("-2 + d8")).toEqual({
      pool: { ...EMPTY_POOL, 8: 1 },
      bonus: -2,
      mode: "normal",
    });
  });

  it("gives back the same expression the palette had sent", () => {
    for (const expression of [
      "2d6 + 1d20 + 3",
      "1d8 - 2",
      "2d20kh1 + 5",
      "1d4 + 2d20kl1",
      "1d100",
    ]) {
      const setup = paletteSetupFor(expression);
      expect(setup).not.toBeNull();
      expect(buildExpression(setup!.pool, setup!.bonus, setup!.mode)).toBe(expression);
    }
  });

  it.each([
    ["2d20ro1kh1 + 5", "reroll"],
    ["4d6kh3", 'other "keep"'],
    ["1d20 - 1d4", "subtracted die"],
    ["2 * 1d6", "multiplication"],
    ["1d6 / 2", "division"],
    ["1d20 + 31", "bonus too large"],
    ["25d6", "more than 24 dice"],
    ["2d20kh1 + 1d20", "advantage with another d20"],
    ["7", "no dice"],
    ["2d7", "invalid expression"],
  ])("cannot rebuild %s (%s)", (expression) => {
    expect(paletteSetupFor(expression)).toBeNull();
  });
});
