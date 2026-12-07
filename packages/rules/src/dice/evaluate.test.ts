import { describe, expect, it } from "vitest";
import { DiceEvaluationError } from "./errors.js";
import { evaluateDiceExpression, type DiceEvaluation } from "./evaluate.js";
import { parseDiceExpression } from "./parser.js";
import { createSeededRandom, createSequenceRandom } from "./random.js";

/** Évalue une expression avec des dés scriptés : `roll("2d6+3", 3, 5)`. */
const roll = (input: string, ...values: number[]): DiceEvaluation =>
  evaluateDiceExpression(parseDiceExpression(input), createSequenceRandom(values));

const total = (input: string, ...values: number[]): number => roll(input, ...values).total;

/** Lance l'évaluation et renvoie l'erreur levée, pour en vérifier le code et la position. */
function evaluationErrorOf(input: string, ...values: number[]): DiceEvaluationError {
  try {
    roll(input, ...values);
  } catch (error) {
    if (error instanceof DiceEvaluationError) {
      return error;
    }
    throw error;
  }
  throw new Error(`Aucune erreur levée pour « ${input} »`);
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
    ])("« %s » avec les dés %j vaut %i", (input, values, expected) => {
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
    ])("arrondit « %s » avec les dés %j à l'entier inférieur : %i", (input, values, expected) => {
      expect(total(input, ...values)).toBe(expected);
    });

    it("signale une division par zéro sur une constante", () => {
      const error = evaluationErrorOf("1d6/0", 4);
      expect(error.code).toBe("DIVISION_BY_ZERO");
      expect(error.span).toEqual({ start: 4, end: 5 });
      expect(error.details).toEqual({ divisor: "0", position: 5 });
      expect(error.message).toBe("Division par zéro : le diviseur « 0 » vaut 0 (position 5).");
    });

    it("signale une division par zéro sur une sous-expression", () => {
      const error = evaluationErrorOf("1d6/(1-1)", 4);
      expect(error.code).toBe("DIVISION_BY_ZERO");
      expect(error.span).toEqual({ start: 4, end: 9 });
      expect(error.details.divisor).toBe("1 - 1");
    });

    it("signale une division par zéro qui dépend des dés", () => {
      // 1d4 - 1 vaut 0 quand le dé tombe sur 1
      expect(evaluationErrorOf("10/(1d4-1)", 1).code).toBe("DIVISION_BY_ZERO");
      expect(total("10/(1d4-1)", 3)).toBe(5);
    });

    it("lève une DiceEvaluationError, qui reste une Error", () => {
      const error = evaluationErrorOf("1/0");
      expect(error).toBeInstanceOf(Error);
      expect(error.name).toBe("DiceEvaluationError");
    });
  });

  describe("zéro", () => {
    it.each(["0*(-1)", "-(0)", "0/(-2)", "-(1d4-1)"])(
      "donne 0 et jamais -0 pour « %s »",
      (input) => {
        expect(Object.is(total(input, 1), 0)).toBe(true);
      },
    );
  });

  describe("détail des groupes", () => {
    it("donne les dés, le sous-total et la position de chaque groupe", () => {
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

    it("lance les dés dans l'ordre du texte, même quand la priorité est différente", () => {
      // 1d4 est calculé après 1d6 * 2, mais il est écrit en premier : il est lancé en premier
      const { groups } = roll("1d4 + 1d6 * 2", 2, 6);
      expect(groups.map((group) => group.sides)).toEqual([4, 6]);
      expect(groups.map((group) => group.rolls)).toEqual([[2], [6]]);
    });

    it("ne renvoie aucun groupe pour une expression sans dé", () => {
      expect(roll("3+4").groups).toEqual([]);
    });
  });

  describe("tirage", () => {
    it("donne le même résultat avec la même graine", () => {
      const tree = parseDiceExpression("10d20 + 4d6");
      const first = evaluateDiceExpression(tree, createSeededRandom(7));
      const second = evaluateDiceExpression(tree, createSeededRandom(7));
      expect(first).toEqual(second);
    });

    it("reste dans les bornes pour 100d100", () => {
      const { total: value, groups } = evaluateDiceExpression(
        parseDiceExpression("100d100"),
        createSeededRandom(1),
      );
      expect(groups[0]?.rolls).toHaveLength(100);
      expect(value).toBeGreaterThanOrEqual(100);
      expect(value).toBeLessThanOrEqual(10_000);
    });

    it.each([0, 7, 2.5])("refuse un tirage impossible (%s sur un d6)", (value) => {
      const tree = parseDiceExpression("1d6");
      expect(() => evaluateDiceExpression(tree, () => value)).toThrow(RangeError);
    });
  });
  describe("garder les dés (kh, kl)", () => {
    it.each([
      ["4d6kh3", [6, 1, 5, 4], 15, [true, false, true, true]],
      ["2d20kh1", [7, 18], 18, [false, true]],
      ["2d20kl1", [7, 18], 7, [true, false]],
      ["2d20kh", [12, 3], 12, [true, false]],
      ["3d6kl2", [6, 2, 4], 6, [false, true, true]],
      ["2d6kh2", [3, 5], 8, [true, true]],
    ])("« %s » avec les dés %j vaut %i", (input, values, expected, kept) => {
      const { total: value, groups } = roll(input, ...values);
      expect(value).toBe(expected);
      expect(groups[0]?.kept).toEqual(kept);
    });

    it("garde en premier le dé tiré en premier, à valeur égale", () => {
      expect(roll("3d6kh1", 5, 5, 2).groups[0]?.kept).toEqual([true, false, false]);
      expect(roll("3d6kl2", 4, 1, 4).groups[0]?.kept).toEqual([true, true, false]);
    });

    it("garde les dés tirés dans l'ordre du tirage", () => {
      expect(roll("4d6kh3", 6, 1, 5, 4).groups[0]?.rolls).toEqual([6, 1, 5, 4]);
    });

    it("compte le sous-total du groupe dans le reste de l'expression", () => {
      expect(total("1d20kh1 + 5", 12)).toBe(17);
      expect(total("2d20kh1 + 5", 3, 14)).toBe(19);
    });
  });
  describe("relancer une fois (ro)", () => {
    it("relance une fois chaque dé trop faible et garde la nouvelle valeur", () => {
      // 1 → relancé en 5 ; 4 → gardé ; 2 → relancé en 3
      const { total: value, groups } = roll("3d6ro2", 1, 5, 4, 2, 3);
      expect(value).toBe(12);
      expect(groups[0]?.rolls).toEqual([5, 4, 3]);
      expect(groups[0]?.rerolledFrom).toEqual([1, null, 2]);
    });

    it("garde la relance même si elle est aussi faible", () => {
      const { total: value, groups } = roll("1d20ro1", 1, 1);
      expect(value).toBe(1);
      expect(groups[0]?.rerolledFrom).toEqual([1]);
    });

    it("ne relance pas les dés au-dessus de la valeur", () => {
      expect(roll("2d6ro2", 3, 6).groups[0]?.rerolledFrom).toEqual([null, null]);
    });

    it("relance avant de garder les dés (avantage avec Chanceux)", () => {
      // 1 → relancé en 15 ; 9 → gardé ; on garde le plus haut des valeurs finales : 15
      const { total: value, groups } = roll("2d20ro1kh1", 1, 15, 9);
      expect(value).toBe(15);
      expect(groups[0]?.rolls).toEqual([15, 9]);
      expect(groups[0]?.kept).toEqual([true, false]);
    });

    it("relance chaque dé aussitôt après son tirage", () => {
      // ordre des appels : dé 1, sa relance, dé 2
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
