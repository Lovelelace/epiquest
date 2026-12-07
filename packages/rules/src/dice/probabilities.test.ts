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

/** Probabilité d'une valeur précise (0 si elle est impossible). */
const chanceOf = (result: DiceProbabilities, value: number): number =>
  result.distribution.find((entry) => entry.value === value)?.probability ?? 0;

const totalProbability = (result: DiceProbabilities): number =>
  result.distribution.reduce((sum, entry) => sum + entry.probability, 0);

/**
 * Compare le calcul exact à l'énumération de toutes les suites de dés possibles. L'énumération
 * donne des probabilités sur tous les jets ; le calcul, parmi les jets qui réussissent.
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
  describe("valeurs connues", () => {
    it("donne une constante avec certitude", () => {
      expect(probabilities("5")).toEqual({
        min: 5,
        max: 5,
        mean: 5,
        distribution: [{ value: 5, probability: 1 }],
        failureProbability: 0,
        exact: true,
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
    it.each(["1d20", "2d6+3", "4d8-1d4", "-(2d6+1)", "20d100"])(
      "donne une distribution de somme 1 pour « %s »",
      (input) => {
        expect(totalProbability(probabilities(input))).toBeCloseTo(1, 10);
      },
    );

    it("calcule 100d100 sans approximation", () => {
      const result = probabilities("100d100");
      expect(result.exact).toBe(true);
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

  describe("multiplication et division", () => {
    it("multiplie chaque résultat", () => {
      const result = probabilities("2d6*2");
      expect([result.min, result.max]).toEqual([4, 24]);
      expect(result.mean).toBeCloseTo(14, 12);
      expect(chanceOf(result, 14)).toBeCloseTo(6 / 36, 15);
      expect(chanceOf(result, 13)).toBe(0);
    });

    it("arrondit la division à l'entier inférieur", () => {
      // 1 → 0 ; 2, 3 → 1 ; 4, 5 → 2 ; 6 → 3
      const result = probabilities("1d6/2");
      expect(result.distribution).toEqual([
        { value: 0, probability: expect.closeTo(1 / 6, 15) as number },
        { value: 1, probability: expect.closeTo(2 / 6, 15) as number },
        { value: 2, probability: expect.closeTo(2 / 6, 15) as number },
        { value: 3, probability: expect.closeTo(1 / 6, 15) as number },
      ]);
    });

    it("arrondit aussi vers le bas les résultats négatifs", () => {
      // -4/2 = -2 ; -3/2 → -2 ; -2/2 = -1 ; -1/2 → -1
      const result = probabilities("(1d4-5)/2");
      expect(result.distribution.map((entry) => entry.value)).toEqual([-2, -1]);
      expect(chanceOf(result, -2)).toBeCloseTo(0.5, 15);
    });

    it("garde le vrai minimum et le vrai maximum d'un produit", () => {
      expect([probabilities("(1d6-3)*(1d6-3)").min, probabilities("(1d6-3)*(1d6-3)").max]).toEqual([
        -6, 9,
      ]);
    });
  });

  describe("division par zéro possible", () => {
    it("donne la probabilité d'échec à part, et la distribution des jets qui réussissent", () => {
      // 1d4 - 1 vaut 0 une fois sur 4 ; sinon 10 / 1, 10 / 2 ou 10 / 3
      const result = probabilities("10/(1d4-1)");
      expect(result.failureProbability).toBeCloseTo(0.25, 15);
      expect(result.distribution.map((entry) => entry.value)).toEqual([3, 5, 10]);
      result.distribution.forEach((entry) => expect(entry.probability).toBeCloseTo(1 / 3, 15));
      expect(result.mean).toBeCloseTo(6, 12);
      expect(totalProbability(result)).toBeCloseTo(1, 12);
    });

    it("cumule les échecs de plusieurs divisions", () => {
      // chaque diviseur vaut 0 une fois sur 4 : le jet réussit (3/4)² = 9/16 fois
      expect(probabilities("6/(1d4-1) + 6/(1d4-1)").failureProbability).toBeCloseTo(7 / 16, 15);
    });

    it.each([
      ["1d6/0", { start: 4, end: 5 }],
      ["1d6/(1-1)", { start: 4, end: 9 }],
    ])("lève DIVISION_BY_ZERO quand « %s » échoue toujours", (input, span) => {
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

  describe("comparaison avec l'énumération, multiplication et division comprises", () => {
    it.each([
      "1d6*1d6",
      "1d4*1d4-1d6",
      "(1d6+1)/1d4",
      "1d6/(1d4-2)",
      "(1d6-3)*(1d6-3)",
      "-(1d8)/3",
      "2d4kh1*(1d4-2)",
      "12/(1d4ro1-2)",
    ])("« %s » donne la même distribution et la même probabilité d'échec", (input) => {
      expectSameAsExhaustive(input);
    });
  });

  describe("garde-fou de temps de calcul", () => {
    it("calcule exactement les jets courants", () => {
      for (const input of ["1d20+5", "2d20kh1", "4d6kh3", "2d6ro2+3", "1d100*1d100"]) {
        expect(probabilities(input).exact).toBe(true);
      }
    });

    // Chaque cas dépasse le budget dès l'estimation du coût, sans calcul exact préalable.
    it.each(["100d100kh50", "(10d100)*(10d100)*(10d100)", "20d100*1000"])(
      "passe à une simulation pour « %s »",
      (input) => {
        expect(probabilities(input).exact).toBe(false);
      },
    );

    it("donne une simulation proche du calcul exact", () => {
      const exact = probabilities("3d6");
      const simulated = probabilities("3d6", 0);
      expect(simulated.exact).toBe(false);
      expect(simulated.mean).toBeCloseTo(exact.mean, 1);
      expect(chanceOf(simulated, 10)).toBeCloseTo(chanceOf(exact, 10), 2);
    });

    it("donne toujours la même simulation pour la même expression", () => {
      expect(probabilities("4d6kh3", 0)).toEqual(probabilities("4d6kh3", 0));
    });

    it("estime aussi la probabilité d'échec", () => {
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
  ])("« %s » atteint %i avec une probabilité de %f", (input, target, expected) => {
    expect(atLeast(input, target)).toBeCloseTo(expected, 12);
  });

  it("compte les jets qui échouent comme n'atteignant pas la valeur", () => {
    // 3, 5 ou 10 parmi les 75 % de jets qui réussissent : 5 ou plus dans 2 cas sur 3
    expect(atLeast("10/(1d4-1)", 5)).toBeCloseTo(0.5, 12);
    expect(atLeast("10/(1d4-1)", 0)).toBeCloseTo(0.75, 12);
  });

  it("donne une estimation proche avec une simulation", () => {
    expect(atLeast("2d20kh1", 11, 0)).toBeCloseTo(0.75, 2);
  });
});
