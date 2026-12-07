import { describe, expect, it } from "vitest";
import { DiceEvaluationError, DiceSyntaxError } from "./errors.js";
import { createSeededRandom, createSequenceRandom } from "./random.js";
import { rollDice } from "./roll.js";

const roll = (input: string, ...values: number[]) => rollDice(input, createSequenceRandom(values));

describe("rollDice", () => {
  it("donne l'expression canonique, le total, les groupes et le détail", () => {
    expect(roll("2D6+3", 3, 5)).toEqual({
      expression: "2d6 + 3",
      total: 11,
      groups: [
        {
          count: 2,
          sides: 6,
          rolls: [3, 5],
          rerolledFrom: [null, null],
          kept: [true, true],
          subtotal: 8,
          span: { start: 0, end: 3 },
        },
      ],
      detail: "2d6 [3, 5] + 3 = 11",
      rollResult: {
        expression: "2d6 + 3",
        dice: [
          { sides: 6, value: 3 },
          { sides: 6, value: 5 },
        ],
        modifier: 3,
        total: 11,
      },
    });
  });

  describe("détail", () => {
    it.each([
      ["d20", [12], "1d20 [12] = 12"],
      ["1d20 + 5", [12], "1d20 [12] + 5 = 17"],
      ["1d8+1d6-2", [8, 1], "1d8 [8] + 1d6 [1] - 2 = 7"],
      ["(1d6+2)*2", [5], "(1d6 [5] + 2) * 2 = 14"],
      ["1d6/2", [5], "1d6 [5] / 2 = 2"],
      ["-1d4+1", [3], "-1d4 [3] + 1 = -2"],
      ["1d6*(-1)", [4], "1d6 [4] * (-1) = -4"],
      ["3+4", [], "3 + 4 = 7"],
      ["4d6*100", [1, 2, 3, 4], "4d6 [1, 2, 3, 4] * 100 = 1000"],
      ["4d6kh3", [6, 1, 5, 4], "4d6kh3 [6, (1), 5, 4] = 15"],
      ["2d20kh + 5", [7, 18], "2d20kh1 [(7), 18] + 5 = 23"],
      ["2D20KL1", [7, 18], "2d20kl1 [7, (18)] = 7"],
      ["2d6ro2", [1, 5, 4], "2d6ro2 [1→5, 4] = 9"],
      ["1d20ro1 + 3", [1, 1], "1d20ro1 [1→1] + 3 = 4"],
      ["2d20ro1kh1", [1, 15, 9], "2d20ro1kh1 [1→15, (9)] = 15"],
      ["2d20ro1kh1", [12, 1, 3], "2d20ro1kh1 [12, (1→3)] = 12"],
    ])("écrit « %s » avec les dés %j sous la forme « %s »", (input, values, detail) => {
      expect(roll(input, ...values).detail).toBe(detail);
    });

    it("place chaque résultat sous son groupe, même quand la priorité change l'ordre de calcul", () => {
      expect(roll("1d4 + 1d6 * 2", 2, 6).detail).toBe("1d4 [2] + 1d6 [6] * 2 = 14");
    });
  });

  it("renvoie un rollResult à null quand le jet n'est pas une somme simple", () => {
    const result = roll("2d6*2", 3, 4);
    expect(result.total).toBe(14);
    expect(result.rollResult).toBeNull();
  });

  it("donne le même jet avec la même graine", () => {
    expect(rollDice("10d20+4d6", createSeededRandom(5))).toEqual(
      rollDice("10d20+4d6", createSeededRandom(5)),
    );
  });

  it("transmet les erreurs de saisie", () => {
    expect(() => roll("2d7")).toThrow(DiceSyntaxError);
  });

  it("transmet les erreurs de jet", () => {
    expect(() => roll("1d6/0", 3)).toThrow(DiceEvaluationError);
  });
});
