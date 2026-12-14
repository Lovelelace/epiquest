import { describe, expect, it } from "vitest";
import type { DiceExpression } from "./ast.js";
import { DiceSyntaxError } from "./errors.js";
import { MAX_CONSTANT, MAX_DICE_PER_GROUP } from "./limits.js";
import { parseDiceExpression } from "./parser.js";

/** Compact form of a tree, without positions, for readable assertions. */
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

/** Runs the parser and returns the thrown error, to check its code and position. */
function errorOf(input: string): DiceSyntaxError {
  try {
    parseDiceExpression(input);
  } catch (error) {
    if (error instanceof DiceSyntaxError) {
      return error;
    }
    throw error;
  }
  throw new Error(`No error thrown for "${input}"`);
}

describe("parseDiceExpression", () => {
  describe("valid expressions", () => {
    it.each([
      ["2d6", "2d6"],
      ["d20", "1d20"],
      ["D20", "1d20"],
      ["2 d 6", "2d6"],
      ["5", 5],
      [`${MAX_DICE_PER_GROUP}d100`, `${MAX_DICE_PER_GROUP}d100`],
      [`${MAX_CONSTANT}`, MAX_CONSTANT],
    ])('reads "%s"', (input, expected) => {
      expect(parse(input)).toEqual(expected);
    });

    it.each([4, 6, 8, 10, 12, 20, 100])("accepts the %i-sided die", (sides) => {
      expect(parse(`1d${sides}`)).toBe(`1d${sides}`);
    });

    it("reads an addition", () => {
      expect(parse("2d6+3")).toEqual(["+", "2d6", 3]);
    });

    it("reads a subtraction", () => {
      expect(parse("1d20 - 1")).toEqual(["-", "1d20", 1]);
    });

    it("reads several dice groups", () => {
      expect(parse("1d8+1d6+2")).toEqual(["+", ["+", "1d8", "1d6"], 2]);
    });

    it("associates operations left to right", () => {
      // 10 - 2 - 3 = (10 - 2) - 3, not 10 - (2 - 3)
      expect(parse("10-2-3")).toEqual(["-", ["-", 10, 2], 3]);
    });
  });

  describe("positions", () => {
    it("gives each node its position in the entered text", () => {
      const tree = parseDiceExpression("2d6 + 3");
      expect(tree).toEqual({
        type: "binary",
        operator: "+",
        span: { start: 0, end: 7 },
        left: { type: "dice", count: 2, sides: 6, span: { start: 0, end: 3 } },
        right: { type: "number", value: 3, span: { start: 6, end: 7 } },
      });
    });

    it('starts a die without a count at the "d"', () => {
      expect(parseDiceExpression(" d20").span).toEqual({ start: 1, end: 4 });
    });
  });

  describe("dice errors", () => {
    it("rejects a die that does not exist in the game", () => {
      const error = errorOf("2d7");
      expect(error.code).toBe("INVALID_DIE_SIZE");
      expect(error.span).toEqual({ start: 2, end: 3 });
      expect(error.details).toMatchObject({ sides: 7, allowed: "d4, d6, d8, d10, d12, d20, d100" });
      expect(error.message).toBe(
        "There is no 7-sided die (position 3). Allowed dice: d4, d6, d8, d10, d12, d20, d100.",
      );
    });

    it.each(["1d0", "1d1", "1d3", "1d1000"])('rejects "%s"', (input) => {
      expect(errorOf(input).code).toBe("INVALID_DIE_SIZE");
    });

    it("rejects zero dice", () => {
      const error = errorOf("0d6");
      expect(error.code).toBe("INVALID_DICE_COUNT");
      expect(error.span).toEqual({ start: 0, end: 1 });
    });

    it(`rejects more than ${MAX_DICE_PER_GROUP} dice in a group`, () => {
      const error = errorOf(`${MAX_DICE_PER_GROUP + 1}d6`);
      expect(error.code).toBe("TOO_MANY_DICE");
      expect(error.details).toEqual({ count: MAX_DICE_PER_GROUP + 1, max: MAX_DICE_PER_GROUP });
      expect(error.message).toBe(
        `Too many dice: ${MAX_DICE_PER_GROUP + 1} (maximum ${MAX_DICE_PER_GROUP} per group).`,
      );
    });

    it.each([
      ["3d", { start: 0, end: 2 }],
      ["d", { start: 0, end: 1 }],
      ["1d6 + d", { start: 6, end: 7 }],
      ["d+3", { start: 0, end: 1 }],
    ])('reports the missing number of sides in "%s"', (input, span) => {
      const error = errorOf(input);
      expect(error.code).toBe("MISSING_DIE_SIZE");
      expect(error.span).toEqual(span);
    });
  });

  describe("constant errors", () => {
    it(`rejects a constant greater than ${MAX_CONSTANT}`, () => {
      const error = errorOf(`1d6+${MAX_CONSTANT + 1}`);
      expect(error.code).toBe("NUMBER_TOO_LARGE");
      expect(error.span).toEqual({ start: 4, end: 8 });
      expect(error.message).toBe(
        `Constant too large: ${MAX_CONSTANT + 1} (maximum ${MAX_CONSTANT}).`,
      );
    });
  });

  describe("structure errors", () => {
    it("reports an incomplete expression", () => {
      const error = errorOf("1d6+");
      expect(error.code).toBe("UNEXPECTED_END");
      expect(error.span).toEqual({ start: 4, end: 4 });
      expect(error.details).toEqual({ after: "+" });
      expect(error.message).toBe(
        'The expression is incomplete: expected a number, a die or a parenthesis after "+".',
      );
    });

    it("reports two values in a row without an operator", () => {
      const error = errorOf("1d6 3");
      expect(error.code).toBe("UNEXPECTED_TOKEN");
      expect(error.span).toEqual({ start: 4, end: 5 });
      expect(error.message).toBe(
        'Unexpected "3" at position 5: expected an operator (+, -, * or /).',
      );
    });

    it("quotes the text as it was entered", () => {
      expect(errorOf("1d6 D").message).toContain('Unexpected "D" at position 5');
    });

    it("rejects a die stuck to another die", () => {
      expect(errorOf("2d6d6").code).toBe("UNEXPECTED_TOKEN");
    });

    it("rejects two operators in a row", () => {
      const error = errorOf("1d6+*2");
      expect(error.code).toBe("UNEXPECTED_TOKEN");
      expect(error.message).toBe(
        'Unexpected "*" at position 5: expected a number, a die or a parenthesis.',
      );
    });

    it("passes tokenizer errors through", () => {
      expect(errorOf("1d6#").code).toBe("UNEXPECTED_CHARACTER");
      expect(errorOf("").code).toBe("EMPTY_EXPRESSION");
    });
  });
  describe("multiplication and division", () => {
    it.each([
      ["2*1d6", ["*", 2, "1d6"]],
      ["1d6/2", ["/", "1d6", 2]],
      ["4d6 * 100", ["*", "4d6", 100]],
    ])('reads "%s"', (input, expected) => {
      expect(parse(input)).toEqual(expected);
    });

    it("gives * and / precedence over + and -", () => {
      expect(parse("1+2*3")).toEqual(["+", 1, ["*", 2, 3]]);
      expect(parse("2*3+1")).toEqual(["+", ["*", 2, 3], 1]);
      expect(parse("1d20+1d6/2-1")).toEqual(["-", ["+", "1d20", ["/", "1d6", 2]], 1]);
    });

    it("associates * and / left to right", () => {
      expect(parse("8/2/2")).toEqual(["/", ["/", 8, 2], 2]);
      expect(parse("8/2*2")).toEqual(["*", ["/", 8, 2], 2]);
    });
  });

  describe("parentheses", () => {
    it("change the order of operations", () => {
      expect(parse("(1+2)*3")).toEqual(["*", ["+", 1, 2], 3]);
      expect(parse("(1d6+2)*2")).toEqual(["*", ["+", "1d6", 2], 2]);
    });

    it("can be nested", () => {
      expect(parse("2*(1d6+(3-1))")).toEqual(["*", 2, ["+", "1d6", ["-", 3, 1]]]);
      expect(parse("((1d4))")).toBe("1d4");
    });

    it("are included in the position of the subexpression", () => {
      expect(parseDiceExpression("((1d4))").span).toEqual({ start: 0, end: 7 });
      expect(parseDiceExpression("(1d6+2)*3").span).toEqual({ start: 0, end: 9 });
    });

    it("report an unclosed parenthesis at the position where it opens", () => {
      const error = errorOf("2*(1d6+2");
      expect(error.code).toBe("MISSING_CLOSING_PARENTHESIS");
      expect(error.span).toEqual({ start: 2, end: 3 });
      expect(error.message).toBe("The parenthesis opened at position 3 is not closed.");
    });

    it("point to the outer parenthesis when that is the one missing", () => {
      expect(errorOf("((1d6)").span).toEqual({ start: 0, end: 1 });
    });

    it("report an extra closing parenthesis", () => {
      const error = errorOf("1d6)");
      expect(error.code).toBe("UNMATCHED_CLOSING_PARENTHESIS");
      expect(error.span).toEqual({ start: 3, end: 4 });
      expect(error.message).toBe("Extra closing parenthesis at position 4.");
    });

    it("reject empty parentheses", () => {
      expect(errorOf("()").code).toBe("UNEXPECTED_TOKEN");
    });

    it("reject a value stuck to a parenthesis", () => {
      expect(errorOf("2(1d6)").code).toBe("UNEXPECTED_TOKEN");
      expect(errorOf("(1d6)2").code).toBe("UNEXPECTED_TOKEN");
    });
  });

  describe("unary minus", () => {
    it.each([
      ["-1d4", ["neg", "1d4"]],
      ["-3", ["neg", 3]],
      ["-(1d6+2)", ["neg", ["+", "1d6", 2]]],
      ["1d6*(-1)", ["*", "1d6", ["neg", 1]]],
      ["-2*3", ["*", ["neg", 2], 3]],
    ])('reads "%s"', (input, expected) => {
      expect(parse(input)).toEqual(expected);
    });

    it("spans the sign and its value", () => {
      expect(parseDiceExpression(" -1d4").span).toEqual({ start: 1, end: 5 });
    });

    it.each(["1d6--2", "2*-1", "--3", "1d6+-2"])(
      'is rejected after an operator, in "%s"',
      (input) => {
        const error = errorOf(input);
        expect(error.code).toBe("UNEXPECTED_TOKEN");
        expect(error.message).toContain("use parentheses");
      },
    );

    it('has no "plus" counterpart', () => {
      expect(errorOf("+3").code).toBe("UNEXPECTED_TOKEN");
    });
  });

  describe("end of expression", () => {
    it.each(["1d6*", "2/", "(", "-"])('reports an incomplete expression "%s"', (input) => {
      expect(errorOf(input).code).toBe("UNEXPECTED_END");
    });
  });
  describe("keeping dice (kh, kl)", () => {
    it.each([
      ["4d6kh3", "4d6kh3"],
      ["2d20kh1", "2d20kh1"],
      ["2d20kl1", "2d20kl1"],
      ["2d20kh", "2d20kh1"],
      ["2D20KL", "2d20kl1"],
      ["2d6kh2", "2d6kh2"],
      ["d20kh1", "1d20kh1"],
    ])('reads "%s" as "%s"', (input, expected) => {
      expect(parse(input)).toBe(expected);
    });

    it("works inside an expression", () => {
      expect(parse("2d20kh1+5")).toEqual(["+", "2d20kh1", 5]);
      expect(parse("4d6kh3*2")).toEqual(["*", "4d6kh3", 2]);
    });

    it("extends the group position to the modifier", () => {
      expect(parseDiceExpression("4d6kh3 + 1")).toMatchObject({
        left: {
          span: { start: 0, end: 6 },
          keep: { mode: "highest", count: 3, span: { start: 3, end: 6 } },
        },
      });
      expect(parseDiceExpression("2d20kh").span).toEqual({ start: 0, end: 6 });
    });

    it("adds no modifier to a group that has none", () => {
      expect(parseDiceExpression("2d6")).not.toHaveProperty("keep");
    });

    it("refuses to keep zero dice", () => {
      const error = errorOf("4d6kh0");
      expect(error.code).toBe("INVALID_KEEP_COUNT");
      expect(error.span).toEqual({ start: 3, end: 6 });
      expect(error.message).toBe("At least 1 die must be kept (position 6).");
    });

    it("refuses to keep more dice than are rolled", () => {
      const error = errorOf("2d6kh3");
      expect(error.code).toBe("INVALID_KEEP_COUNT");
      expect(error.details).toEqual({ keep: 3, dice: 2, position: 6 });
      expect(error.message).toBe("Cannot keep 3 dice out of 2 rolled (position 6).");
      expect(errorOf("d20kh2").message).toBe("Cannot keep 2 dice out of 1 rolled (position 6).");
    });

    it.each(["3kh1", "(2d20)kh1", "4d6kh3kl1", "kh1"])('rejects "%s"', (input) => {
      expect(errorOf(input).code).toBe("UNEXPECTED_TOKEN");
    });
  });
  describe("reroll once (ro)", () => {
    it.each([
      ["2d6ro2", "2d6ro2"],
      ["1d20ro1", "1d20ro1"],
      ["1d20ro", "1d20ro1"],
      ["2D6RO2", "2d6ro2"],
      ["2d20ro1kh1", "2d20ro1kh1"],
      ["2d20rokl", "2d20ro1kl1"],
      ["1d20ro19", "1d20ro19"],
    ])('reads "%s" as "%s"', (input, expected) => {
      expect(parse(input)).toBe(expected);
    });

    it("works inside an expression", () => {
      expect(parse("2d6ro2+3")).toEqual(["+", "2d6ro2", 3]);
    });

    it("extends the group position to the last modifier", () => {
      expect(parseDiceExpression("2d6ro2").span).toEqual({ start: 0, end: 6 });
      expect(parseDiceExpression("2d20ro1kh1")).toMatchObject({
        span: { start: 0, end: 10 },
        reroll: { threshold: 1, span: { start: 4, end: 7 } },
        keep: { mode: "highest", count: 1, span: { start: 7, end: 10 } },
      });
      expect(parseDiceExpression("1d20ro").span).toEqual({ start: 0, end: 6 });
    });

    it("adds no reroll to a group that has none", () => {
      expect(parseDiceExpression("4d6kh3")).not.toHaveProperty("reroll");
    });

    it.each([
      ["1d6ro6", 6, 6],
      ["1d6ro0", 0, 6],
      ["1d4ro10", 10, 4],
    ])('rejects "%s": the value must be from 1 to sides minus 1', (input, threshold, sides) => {
      const error = errorOf(input);
      expect(error.code).toBe("INVALID_REROLL_THRESHOLD");
      expect(error.details).toMatchObject({ threshold, sides });
    });

    it("explains the impossible reroll value", () => {
      expect(errorOf("1d6ro6").message).toBe(
        "Impossible reroll value: 6 on a 6-sided die (position 6). It must be from 1 to 5.",
      );
    });

    it("rejects ro after kh, explaining the order to follow", () => {
      const error = errorOf("2d20kh1ro1");
      expect(error.code).toBe("UNEXPECTED_TOKEN");
      expect(error.message).toContain('"ro" goes before "kh" or "kl"');
    });

    it.each(["3ro1", "(1d6)ro1", "2d6ro1ro1"])('rejects "%s"', (input) => {
      expect(errorOf(input).code).toBe("UNEXPECTED_TOKEN");
    });
  });
});
