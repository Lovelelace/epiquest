import { describe, expect, it } from "vitest";
import type { DiceExpression } from "./ast.js";
import { DiceSyntaxError } from "./errors.js";
import { MAX_CONSTANT, MAX_DICE_PER_GROUP } from "./limits.js";
import { parseDiceExpression } from "./parser.js";

/** Forme compacte d'un arbre, sans les positions, pour des assertions lisibles. */
function shape(node: DiceExpression): unknown {
  switch (node.type) {
    case "dice": {
      const reroll = node.reroll ? `ro${node.reroll.threshold}` : "";
      const keep = node.keep
        ? `${node.keep.mode === "highest" ? "kh" : "kl"}${node.keep.count}`
        : "";
      return `${node.count}d${node.sides}${reroll}${keep}`;
    }
    case "number":
      return node.value;
    case "binary":
      return [node.operator, shape(node.left), shape(node.right)];
    case "negate":
      return ["neg", shape(node.operand)];
  }
}

const parse = (input: string): unknown => shape(parseDiceExpression(input));

/** Lance le parseur et renvoie l'erreur levée, pour en vérifier le code et la position. */
function errorOf(input: string): DiceSyntaxError {
  try {
    parseDiceExpression(input);
  } catch (error) {
    if (error instanceof DiceSyntaxError) {
      return error;
    }
    throw error;
  }
  throw new Error(`Aucune erreur levée pour « ${input} »`);
}

describe("parseDiceExpression", () => {
  describe("expressions valides", () => {
    it.each([
      ["2d6", "2d6"],
      ["d20", "1d20"],
      ["D20", "1d20"],
      ["2 d 6", "2d6"],
      ["5", 5],
      [`${MAX_DICE_PER_GROUP}d100`, `${MAX_DICE_PER_GROUP}d100`],
      [`${MAX_CONSTANT}`, MAX_CONSTANT],
    ])("lit « %s »", (input, expected) => {
      expect(parse(input)).toEqual(expected);
    });

    it.each([4, 6, 8, 10, 12, 20, 100])("accepte le dé à %i faces", (sides) => {
      expect(parse(`1d${sides}`)).toBe(`1d${sides}`);
    });

    it("lit une addition", () => {
      expect(parse("2d6+3")).toEqual(["+", "2d6", 3]);
    });

    it("lit une soustraction", () => {
      expect(parse("1d20 - 1")).toEqual(["-", "1d20", 1]);
    });

    it("lit plusieurs groupes de dés", () => {
      expect(parse("1d8+1d6+2")).toEqual(["+", ["+", "1d8", "1d6"], 2]);
    });

    it("associe les opérations de gauche à droite", () => {
      // 10 - 2 - 3 = (10 - 2) - 3, et non 10 - (2 - 3)
      expect(parse("10-2-3")).toEqual(["-", ["-", 10, 2], 3]);
    });
  });

  describe("positions", () => {
    it("donne à chaque nœud sa position dans le texte saisi", () => {
      const tree = parseDiceExpression("2d6 + 3");
      expect(tree).toEqual({
        type: "binary",
        operator: "+",
        span: { start: 0, end: 7 },
        left: { type: "dice", count: 2, sides: 6, span: { start: 0, end: 3 } },
        right: { type: "number", value: 3, span: { start: 6, end: 7 } },
      });
    });

    it("fait commencer un dé sans nombre au « d »", () => {
      expect(parseDiceExpression(" d20").span).toEqual({ start: 1, end: 4 });
    });
  });

  describe("erreurs sur les dés", () => {
    it("refuse un dé qui n'existe pas dans le jeu", () => {
      const error = errorOf("2d7");
      expect(error.code).toBe("INVALID_DIE_SIZE");
      expect(error.span).toEqual({ start: 2, end: 3 });
      expect(error.details).toMatchObject({ sides: 7, allowed: "d4, d6, d8, d10, d12, d20, d100" });
      expect(error.message).toBe(
        "Le dé à 7 faces n'existe pas (position 3). Dés autorisés : d4, d6, d8, d10, d12, d20, d100.",
      );
    });

    it.each(["1d0", "1d1", "1d3", "1d1000"])("refuse « %s »", (input) => {
      expect(errorOf(input).code).toBe("INVALID_DIE_SIZE");
    });

    it("refuse zéro dé", () => {
      const error = errorOf("0d6");
      expect(error.code).toBe("INVALID_DICE_COUNT");
      expect(error.span).toEqual({ start: 0, end: 1 });
    });

    it(`refuse plus de ${MAX_DICE_PER_GROUP} dés dans un groupe`, () => {
      const error = errorOf(`${MAX_DICE_PER_GROUP + 1}d6`);
      expect(error.code).toBe("TOO_MANY_DICE");
      expect(error.details).toEqual({ count: MAX_DICE_PER_GROUP + 1, max: MAX_DICE_PER_GROUP });
      expect(error.message).toBe(
        `Trop de dés : ${MAX_DICE_PER_GROUP + 1} (maximum ${MAX_DICE_PER_GROUP} par groupe).`,
      );
    });

    it.each([
      ["3d", { start: 0, end: 2 }],
      ["d", { start: 0, end: 1 }],
      ["1d6 + d", { start: 6, end: 7 }],
      ["d+3", { start: 0, end: 1 }],
    ])("signale le nombre de faces manquant dans « %s »", (input, span) => {
      const error = errorOf(input);
      expect(error.code).toBe("MISSING_DIE_SIZE");
      expect(error.span).toEqual(span);
    });
  });

  describe("erreurs sur les constantes", () => {
    it(`refuse une constante supérieure à ${MAX_CONSTANT}`, () => {
      const error = errorOf(`1d6+${MAX_CONSTANT + 1}`);
      expect(error.code).toBe("NUMBER_TOO_LARGE");
      expect(error.span).toEqual({ start: 4, end: 8 });
      expect(error.message).toBe(
        `Constante trop grande : ${MAX_CONSTANT + 1} (maximum ${MAX_CONSTANT}).`,
      );
    });
  });

  describe("erreurs de structure", () => {
    it("signale une expression incomplète", () => {
      const error = errorOf("1d6+");
      expect(error.code).toBe("UNEXPECTED_END");
      expect(error.span).toEqual({ start: 4, end: 4 });
      expect(error.details).toEqual({ after: "+" });
      expect(error.message).toBe(
        "L'expression est incomplète : un nombre, un dé ou une parenthèse est attendu après « + ».",
      );
    });

    it("signale deux valeurs qui se suivent sans opérateur", () => {
      const error = errorOf("1d6 3");
      expect(error.code).toBe("UNEXPECTED_TOKEN");
      expect(error.span).toEqual({ start: 4, end: 5 });
      expect(error.message).toBe(
        "« 3 » inattendu en position 5 : un opérateur (+, -, * ou /) est attendu.",
      );
    });

    it("cite le texte tel qu'il a été saisi", () => {
      expect(errorOf("1d6 D").message).toContain("« D » inattendu en position 5");
    });

    it("refuse un dé collé à un autre dé", () => {
      expect(errorOf("2d6d6").code).toBe("UNEXPECTED_TOKEN");
    });

    it("refuse deux opérateurs qui se suivent", () => {
      const error = errorOf("1d6+*2");
      expect(error.code).toBe("UNEXPECTED_TOKEN");
      expect(error.message).toBe(
        "« * » inattendu en position 5 : un nombre, un dé ou une parenthèse est attendu.",
      );
    });

    it("transmet les erreurs du tokenizer", () => {
      expect(errorOf("1d6#").code).toBe("UNEXPECTED_CHARACTER");
      expect(errorOf("").code).toBe("EMPTY_EXPRESSION");
    });
  });
  describe("multiplication et division", () => {
    it.each([
      ["2*1d6", ["*", 2, "1d6"]],
      ["1d6/2", ["/", "1d6", 2]],
      ["4d6 * 100", ["*", "4d6", 100]],
    ])("lit « %s »", (input, expected) => {
      expect(parse(input)).toEqual(expected);
    });

    it("donne la priorité à * et / sur + et -", () => {
      expect(parse("1+2*3")).toEqual(["+", 1, ["*", 2, 3]]);
      expect(parse("2*3+1")).toEqual(["+", ["*", 2, 3], 1]);
      expect(parse("1d20+1d6/2-1")).toEqual(["-", ["+", "1d20", ["/", "1d6", 2]], 1]);
    });

    it("associe * et / de gauche à droite", () => {
      expect(parse("8/2/2")).toEqual(["/", ["/", 8, 2], 2]);
      expect(parse("8/2*2")).toEqual(["*", ["/", 8, 2], 2]);
    });
  });

  describe("parenthèses", () => {
    it("changent l'ordre des opérations", () => {
      expect(parse("(1+2)*3")).toEqual(["*", ["+", 1, 2], 3]);
      expect(parse("(1d6+2)*2")).toEqual(["*", ["+", "1d6", 2], 2]);
    });

    it("peuvent être imbriquées", () => {
      expect(parse("2*(1d6+(3-1))")).toEqual(["*", 2, ["+", "1d6", ["-", 3, 1]]]);
      expect(parse("((1d4))")).toBe("1d4");
    });

    it("sont incluses dans la position de la sous-expression", () => {
      expect(parseDiceExpression("((1d4))").span).toEqual({ start: 0, end: 7 });
      expect(parseDiceExpression("(1d6+2)*3").span).toEqual({ start: 0, end: 9 });
    });

    it("signalent une parenthèse non fermée, à la position de son ouverture", () => {
      const error = errorOf("2*(1d6+2");
      expect(error.code).toBe("MISSING_CLOSING_PARENTHESIS");
      expect(error.span).toEqual({ start: 2, end: 3 });
      expect(error.message).toBe("La parenthèse ouverte en position 3 n'est pas fermée.");
    });

    it("désignent la parenthèse extérieure quand c'est elle qui manque", () => {
      expect(errorOf("((1d6)").span).toEqual({ start: 0, end: 1 });
    });

    it("signalent une parenthèse fermante en trop", () => {
      const error = errorOf("1d6)");
      expect(error.code).toBe("UNMATCHED_CLOSING_PARENTHESIS");
      expect(error.span).toEqual({ start: 3, end: 4 });
      expect(error.message).toBe("Parenthèse fermante en trop en position 4.");
    });

    it("refusent des parenthèses vides", () => {
      expect(errorOf("()").code).toBe("UNEXPECTED_TOKEN");
    });

    it("refusent une valeur collée à une parenthèse", () => {
      expect(errorOf("2(1d6)").code).toBe("UNEXPECTED_TOKEN");
      expect(errorOf("(1d6)2").code).toBe("UNEXPECTED_TOKEN");
    });
  });

  describe("moins unaire", () => {
    it.each([
      ["-1d4", ["neg", "1d4"]],
      ["-3", ["neg", 3]],
      ["-(1d6+2)", ["neg", ["+", "1d6", 2]]],
      ["1d6*(-1)", ["*", "1d6", ["neg", 1]]],
      ["-2*3", ["*", ["neg", 2], 3]],
    ])("lit « %s »", (input, expected) => {
      expect(parse(input)).toEqual(expected);
    });

    it("porte la position du signe et de sa valeur", () => {
      expect(parseDiceExpression(" -1d4").span).toEqual({ start: 1, end: 5 });
    });

    it.each(["1d6--2", "2*-1", "--3", "1d6+-2"])(
      "est refusé après un opérateur, dans « %s »",
      (input) => {
        const error = errorOf(input);
        expect(error.code).toBe("UNEXPECTED_TOKEN");
        expect(error.message).toContain("utilisez des parenthèses");
      },
    );

    it("n'existe pas en version « plus »", () => {
      expect(errorOf("+3").code).toBe("UNEXPECTED_TOKEN");
    });
  });

  describe("fin d'expression", () => {
    it.each(["1d6*", "2/", "(", "-"])("signale une expression incomplète « %s »", (input) => {
      expect(errorOf(input).code).toBe("UNEXPECTED_END");
    });
  });
  describe("garder les dés (kh, kl)", () => {
    it.each([
      ["4d6kh3", "4d6kh3"],
      ["2d20kh1", "2d20kh1"],
      ["2d20kl1", "2d20kl1"],
      ["2d20kh", "2d20kh1"],
      ["2D20KL", "2d20kl1"],
      ["2d6kh2", "2d6kh2"],
      ["d20kh1", "1d20kh1"],
    ])("lit « %s » comme « %s »", (input, expected) => {
      expect(parse(input)).toBe(expected);
    });

    it("s'utilise dans une expression", () => {
      expect(parse("2d20kh1+5")).toEqual(["+", "2d20kh1", 5]);
      expect(parse("4d6kh3*2")).toEqual(["*", "4d6kh3", 2]);
    });

    it("étend la position du groupe jusqu'au modificateur", () => {
      expect(parseDiceExpression("4d6kh3 + 1")).toMatchObject({
        left: {
          span: { start: 0, end: 6 },
          keep: { mode: "highest", count: 3, span: { start: 3, end: 6 } },
        },
      });
      expect(parseDiceExpression("2d20kh").span).toEqual({ start: 0, end: 6 });
    });

    it("n'ajoute pas de modificateur à un groupe qui n'en a pas", () => {
      expect(parseDiceExpression("2d6")).not.toHaveProperty("keep");
    });

    it("refuse de garder zéro dé", () => {
      const error = errorOf("4d6kh0");
      expect(error.code).toBe("INVALID_KEEP_COUNT");
      expect(error.span).toEqual({ start: 3, end: 6 });
      expect(error.message).toBe("Il faut garder au moins 1 dé (position 6).");
    });

    it("refuse de garder plus de dés qu'on n'en lance", () => {
      const error = errorOf("2d6kh3");
      expect(error.code).toBe("INVALID_KEEP_COUNT");
      expect(error.details).toEqual({ keep: 3, dice: 2, position: 6 });
      expect(error.message).toBe("Impossible de garder 3 dés sur 2 lancés (position 6).");
      expect(errorOf("d20kh2").message).toBe(
        "Impossible de garder 2 dés sur 1 lancé (position 6).",
      );
    });

    it.each(["3kh1", "(2d20)kh1", "4d6kh3kl1", "kh1"])("refuse « %s »", (input) => {
      expect(errorOf(input).code).toBe("UNEXPECTED_TOKEN");
    });
  });
  describe("relancer une fois (ro)", () => {
    it.each([
      ["2d6ro2", "2d6ro2"],
      ["1d20ro1", "1d20ro1"],
      ["1d20ro", "1d20ro1"],
      ["2D6RO2", "2d6ro2"],
      ["2d20ro1kh1", "2d20ro1kh1"],
      ["2d20rokl", "2d20ro1kl1"],
      ["1d20ro19", "1d20ro19"],
    ])("lit « %s » comme « %s »", (input, expected) => {
      expect(parse(input)).toBe(expected);
    });

    it("s'utilise dans une expression", () => {
      expect(parse("2d6ro2+3")).toEqual(["+", "2d6ro2", 3]);
    });

    it("étend la position du groupe jusqu'au dernier modificateur", () => {
      expect(parseDiceExpression("2d6ro2").span).toEqual({ start: 0, end: 6 });
      expect(parseDiceExpression("2d20ro1kh1")).toMatchObject({
        span: { start: 0, end: 10 },
        reroll: { threshold: 1, span: { start: 4, end: 7 } },
        keep: { mode: "highest", count: 1, span: { start: 7, end: 10 } },
      });
      expect(parseDiceExpression("1d20ro").span).toEqual({ start: 0, end: 6 });
    });

    it("n'ajoute pas de relance à un groupe qui n'en a pas", () => {
      expect(parseDiceExpression("4d6kh3")).not.toHaveProperty("reroll");
    });

    it.each([
      ["1d6ro6", 6, 6],
      ["1d6ro0", 0, 6],
      ["1d4ro10", 10, 4],
    ])("refuse « %s » : la valeur doit aller de 1 aux faces moins 1", (input, threshold, sides) => {
      const error = errorOf(input);
      expect(error.code).toBe("INVALID_REROLL_THRESHOLD");
      expect(error.details).toMatchObject({ threshold, sides });
    });

    it("explique la valeur de relance impossible", () => {
      expect(errorOf("1d6ro6").message).toBe(
        "Valeur de relance impossible : 6 sur un dé à 6 faces (position 6). Elle doit aller de 1 à 5.",
      );
    });

    it("refuse ro après kh, avec l'ordre à suivre", () => {
      const error = errorOf("2d20kh1ro1");
      expect(error.code).toBe("UNEXPECTED_TOKEN");
      expect(error.message).toContain("« ro » s'écrit avant « kh » ou « kl »");
    });

    it.each(["3ro1", "(1d6)ro1", "2d6ro1ro1"])("refuse « %s »", (input) => {
      expect(errorOf(input).code).toBe("UNEXPECTED_TOKEN");
    });
  });
});
