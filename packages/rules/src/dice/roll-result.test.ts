import { describe, expect, it } from "vitest";
import { evaluateDiceExpression } from "./evaluate.js";
import { parseDiceExpression } from "./parser.js";
import { createSequenceRandom } from "./random.js";
import { toRollResult } from "./roll-result.js";

/** Lance une expression avec des dés scriptés et la convertit au format RollResult. */
function convert(input: string, ...values: number[]) {
  const tree = parseDiceExpression(input);
  return toRollResult(tree, evaluateDiceExpression(tree, createSequenceRandom(values)));
}

describe("toRollResult", () => {
  it("convertit un jet de d20 avec modificateur", () => {
    expect(convert("D20+5", 12)).toEqual({
      expression: "1d20 + 5",
      dice: [{ sides: 20, value: 12 }],
      modifier: 5,
      total: 17,
    });
  });

  it("met tous les dés à plat et additionne les constantes", () => {
    expect(convert("2d6 + 1d4 - 1", 3, 5, 2)).toEqual({
      expression: "2d6 + 1d4 - 1",
      dice: [
        { sides: 6, value: 3 },
        { sides: 6, value: 5 },
        { sides: 4, value: 2 },
      ],
      modifier: -1,
      total: 9,
    });
  });

  it.each([
    ["1d20", [10], 0],
    ["-2 + 1d6", [4], -2],
    ["3", [], 3],
    ["5 - (2 - 1d4)", [1], 3],
    ["1d8 + 1d6 + 2 + 3", [1, 1], 5],
  ])("accepte la somme simple « %s » (modificateur %i)", (input, values, modifier) => {
    const result = convert(input, ...values);
    expect(result?.modifier).toBe(modifier);
  });

  it.each([
    ["2d6*2", [3, 3]],
    ["1d6/2", [4]],
    ["10 - 1d4", [2]],
    ["-1d4", [2]],
    ["5 - (2 + 1d4)", [1]],
    ["(1d6 + 1) * 1", [3]],
    ["2d20kh1 + 5", [7, 18]],
    ["4d6kh3", [6, 1, 5, 4]],
  ])(
    "renvoie null pour « %s », qui n'est pas une somme de dés et de constantes",
    (input, values) => {
      expect(convert(input, ...values)).toBeNull();
    },
  );

  it("garantit que le total vaut la somme des dés plus le modificateur", () => {
    for (const input of ["2d6+3", "1d20-1", "4d6+1d8-2+5", "-3+2d4"]) {
      const result = convert(input, ...Array.from({ length: 10 }, () => 2));
      expect(result).not.toBeNull();
      if (result) {
        const diceSum = result.dice.reduce((sum, die) => sum + die.value, 0);
        expect(result.total).toBe(diceSum + result.modifier);
      }
    }
  });
  it("accepte les relances en ne gardant que les valeurs finales", () => {
    expect(convert("2d6ro2 + 3", 1, 5, 4)).toEqual({
      expression: "2d6ro2 + 3",
      dice: [
        { sides: 6, value: 5 },
        { sides: 6, value: 4 },
      ],
      modifier: 3,
      total: 12,
    });
  });

  it("refuse une relance combinée à kh, à cause du dé écarté", () => {
    expect(convert("2d20ro1kh1", 1, 15, 9)).toBeNull();
  });
});
