import { describe, expect, it } from "vitest";
import { parseDiceExpression } from "./parser.js";
import { diceProbabilities, type DiceProbabilities } from "./probabilities.js";
import { exhaustiveDistribution } from "./test-helpers.js";

const probabilities = (input: string): DiceProbabilities =>
  diceProbabilities(parseDiceExpression(input));

/** Probabilité d'une valeur précise (0 si elle est impossible). */
const chanceOf = (result: DiceProbabilities, value: number): number =>
  result.distribution.find((entry) => entry.value === value)?.probability ?? 0;

const totalProbability = (result: DiceProbabilities): number =>
  result.distribution.reduce((sum, entry) => sum + entry.probability, 0);

/** Compare le calcul exact à l'énumération de toutes les suites de dés possibles. */
function expectSameAsExhaustive(input: string): void {
  const computed = probabilities(input);
  const reference = exhaustiveDistribution(parseDiceExpression(input));
  expect(computed.distribution.map((entry) => entry.value)).toEqual(
    reference.distribution.map((entry) => entry.value),
  );
  computed.distribution.forEach((entry, index) => {
    expect(entry.probability).toBeCloseTo(reference.distribution[index]?.probability ?? -1, 12);
  });
}

describe("diceProbabilities", () => {
  describe("valeurs connues", () => {
    it("donne une constante avec certitude", () => {
      expect(probabilities("5")).toEqual({
        min: 5,
        max: 5,
        mean: 5,
        distribution: [{ value: 5, probability: 1 }],
      });
    });

    it("répartit également les faces d'un dé", () => {
      const result = probabilities("1d6");
      expect(result.distribution).toHaveLength(6);
      result.distribution.forEach((entry) => expect(entry.probability).toBeCloseTo(1 / 6, 15));
      expect(result.mean).toBeCloseTo(3.5, 12);
    });

    it("donne la distribution en triangle de 2d6", () => {
      const result = probabilities("2d6");
      expect(result.min).toBe(2);
      expect(result.max).toBe(12);
      expect(result.mean).toBeCloseTo(7, 12);
      expect(chanceOf(result, 7)).toBeCloseTo(6 / 36, 15);
      expect(chanceOf(result, 2)).toBeCloseTo(1 / 36, 15);
      expect(chanceOf(result, 12)).toBeCloseTo(1 / 36, 15);
    });

    it("donne la probabilité de 10 sur 3d6", () => {
      expect(chanceOf(probabilities("3d6"), 10)).toBeCloseTo(27 / 216, 15);
    });

    it("décale la distribution d'une constante", () => {
      const result = probabilities("1d20 + 5");
      expect([result.min, result.max]).toEqual([6, 25]);
      expect(result.mean).toBeCloseTo(15.5, 12);
    });

    it("gère la soustraction de dés", () => {
      const result = probabilities("1d6 - 1d6");
      expect([result.min, result.max]).toEqual([-5, 5]);
      expect(result.mean).toBeCloseTo(0, 12);
      expect(chanceOf(result, 0)).toBeCloseTo(6 / 36, 15);
    });

    it("gère le moins unaire", () => {
      const result = probabilities("-1d4");
      expect(result.distribution.map((entry) => entry.value)).toEqual([-4, -3, -2, -1]);
      expect(result.mean).toBeCloseTo(-2.5, 12);
    });
  });

  describe("propriétés", () => {
    it.each(["1d20", "2d6+3", "4d8-1d4", "-(2d6+1)", "100d100"])(
      "donne une distribution de somme 1 pour « %s »",
      (input) => {
        expect(totalProbability(probabilities(input))).toBeCloseTo(1, 10);
      },
    );

    it("calcule 100d100 sans approximation", () => {
      const result = probabilities("100d100");
      expect([result.min, result.max]).toEqual([100, 10_000]);
      expect(result.mean).toBeCloseTo(5050, 6);
      expect(chanceOf(result, 100)).toBeCloseTo(100 ** -100, 200);
    });

    it("garde le vrai minimum et le vrai maximum, même quand leur probabilité est trop petite", () => {
      // 300 n'arrive qu'avec 300 dés à 1 : probabilité 20^-300, soit environ 10^-390
      const result = probabilities("100d20 + 100d20 + 100d20");
      expect([result.min, result.max]).toEqual([300, 6000]);
      expect(result.distribution.length).toBeLessThan(result.max - result.min + 1);
      expect(result.mean).toBeCloseTo(3150, 6);
    });

    it("trie les résultats du plus petit au plus grand", () => {
      const values = probabilities("2d6 - 1d8").distribution.map((entry) => entry.value);
      expect(values).toEqual([...values].sort((a, b) => a - b));
    });
  });

  describe("comparaison avec l'énumération de tous les jets possibles", () => {
    it.each(["2d4+1d6-2", "1d8-1d4", "-1d6+3", "3d4", "(1d4+1)-(1d6-2)", "d20+d4"])(
      "« %s » donne la même distribution",
      (input) => {
        expectSameAsExhaustive(input);
      },
    );
  });

  describe("relancer une fois (ro)", () => {
    it("rend les faces relancées moins probables", () => {
      // 1 n'apparaît qu'après une relance : 1/6 × 1/6 ; 6 apparaît du premier coup ou à la relance
      const result = probabilities("1d6ro1");
      expect(chanceOf(result, 1)).toBeCloseTo(1 / 36, 15);
      expect(chanceOf(result, 6)).toBeCloseTo(1 / 6 + 1 / 36, 15);
      expect(totalProbability(result)).toBeCloseTo(1, 12);
    });

    it("augmente la moyenne de l'arme à deux mains", () => {
      // 2d6ro2 : 8,33 en moyenne, contre 7 sans relance
      expect(probabilities("2d6ro2").mean).toBeCloseTo(50 / 6, 12);
    });

    it("garde toutes les valeurs possibles", () => {
      expect(probabilities("1d20ro1").distribution).toHaveLength(20);
    });
  });

  describe("garder les dés (kh, kl)", () => {
    it("donne la moyenne connue de 4d6kh3", () => {
      const result = probabilities("4d6kh3");
      expect([result.min, result.max]).toEqual([3, 18]);
      expect(result.mean).toBeCloseTo(15_869 / 1296, 12);
      expect(chanceOf(result, 18)).toBeCloseTo(21 / 1296, 15);
    });

    it("donne les moyennes de l'avantage et du désavantage", () => {
      expect(probabilities("2d20kh1").mean).toBeCloseTo(13.825, 12);
      expect(probabilities("2d20kl1").mean).toBeCloseTo(7.175, 12);
      // faire 20 avec l'avantage : 1 - (19/20)²
      expect(chanceOf(probabilities("2d20kh1"), 20)).toBeCloseTo(39 / 400, 15);
    });

    it("donne la même distribution que sans modificateur quand on garde tous les dés", () => {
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
      "donne une distribution de somme 1 pour « %s »",
      (input) => {
        expect(totalProbability(probabilities(input))).toBeCloseTo(1, 10);
      },
    );
  });

  describe("comparaison avec l'énumération, modificateurs compris", () => {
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
    ])("« %s » donne la même distribution", (input) => {
      expectSameAsExhaustive(input);
    });
  });

  describe("pas encore pris en charge (sous-issue 4.3)", () => {
    it.each(["2d6*2", "1d6/2"])("refuse « %s » pour l'instant", (input) => {
      expect(() => probabilities(input)).toThrow(/pas encore calculées/);
    });
  });
});
