import { describe, expect, it } from "vitest";
import { paletteSetupFor } from "./history";
import { EMPTY_POOL, buildExpression } from "./palette";

describe("paletteSetupFor", () => {
  it("recompose les dés et le bonus d'un jet de la palette", () => {
    expect(paletteSetupFor("2d6 + 1d20 + 1d100 + 3")).toEqual({
      pool: { ...EMPTY_POOL, 6: 2, 20: 1, 100: 1 },
      bonus: 3,
      mode: "normal",
    });
  });

  it("recompose l'avantage et le désavantage", () => {
    expect(paletteSetupFor("2d20kh1 + 5")).toEqual({
      pool: { ...EMPTY_POOL, 20: 1 },
      bonus: 5,
      mode: "advantage",
    });
    expect(paletteSetupFor("1d4 + 2d20kl1")?.mode).toBe("disadvantage");
  });

  it("additionne les groupes d'un même dé et les constantes", () => {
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

  it("redonne la même expression que la palette avait envoyée", () => {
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
    ["2d20ro1kh1 + 5", "relance"],
    ["4d6kh3", "autre « garder »"],
    ["1d20 - 1d4", "dé soustrait"],
    ["2 * 1d6", "multiplication"],
    ["1d6 / 2", "division"],
    ["1d20 + 31", "bonus trop grand"],
    ["25d6", "plus de 24 dés"],
    ["2d20kh1 + 1d20", "avantage avec un autre d20"],
    ["7", "aucun dé"],
    ["2d7", "expression invalide"],
  ])("ne sait pas recomposer %s (%s)", (expression) => {
    expect(paletteSetupFor(expression)).toBeNull();
  });
});
