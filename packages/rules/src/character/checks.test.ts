import { describe, expect, it } from "vitest";
import { DiceSyntaxError } from "../dice/errors.js";
import { rollCheck, rollDamage } from "./checks.js";

const fixed = (...values: number[]) => {
  let index = 0;
  return () => values[index++] ?? 1;
};

describe("rollCheck", () => {
  it("ajoute le modificateur au d20, au format du moteur", () => {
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

  it("écrit un modificateur négatif et omet un modificateur nul", () => {
    expect(rollCheck(fixed(5), -1).expression).toBe("1d20 - 1");
    expect(rollCheck(fixed(5), 0).expression).toBe("1d20");
  });

  it("garde le meilleur de 2d20 avec avantage, le pire avec désavantage", () => {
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

  it("refuse un dé hors de 1 à 20", () => {
    expect(() => rollCheck(fixed(21), 0)).toThrow(RangeError);
  });
});

describe("rollDamage", () => {
  it("lance les dés de l'arme et ajoute le modificateur", () => {
    expect(rollDamage(fixed(3, 5), "2d6", 2)).toMatchObject({
      expression: "2d6 + 2",
      total: 10,
      detail: "2d6 [3, 5] + 2 = 10",
    });
  });

  it("accepte toute la notation du moteur", () => {
    expect(rollDamage(fixed(3, 5, 2), "2d6 + 1d4", 1)).toMatchObject({
      expression: "2d6 + 1d4 + 1",
      total: 11,
    });
  });

  it("ne descend pas sous 0 dégât, et le dit dans le détail", () => {
    expect(rollDamage(fixed(1), "1d4", -3)).toMatchObject({
      total: 0,
      detail: "1d4 [1] - 3 = -2, dégâts ramenés à 0",
    });
  });

  it("refuse des dés qui ne sont pas une expression valide", () => {
    expect(() => rollDamage(fixed(1), "2d7", 0)).toThrow(DiceSyntaxError);
  });
});
