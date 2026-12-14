import { describe, expect, it } from "vitest";
import { DiceSyntaxError } from "./errors.js";
import { MAX_EXPRESSION_LENGTH } from "./limits.js";
import { tokenize, type Token } from "./tokenizer.js";

/** Tokens without their positions, to compare only their kind and value. */
function kinds(tokens: Token[]): (string | number)[] {
  return tokens.map((token) => (token.kind === "number" ? token.value : token.kind));
}

/** Runs tokenize and returns the thrown error, to check its code and position. */
function errorOf(input: string): DiceSyntaxError {
  try {
    tokenize(input);
  } catch (error) {
    if (error instanceof DiceSyntaxError) {
      return error;
    }
    throw error;
  }
  throw new Error(`No error thrown for "${input}"`);
}

describe("tokenize", () => {
  describe("splitting", () => {
    it("splits 2d6+3 into number, d, number, +, number, end", () => {
      expect(kinds(tokenize("2d6+3"))).toEqual([2, "d", 6, "+", 3, "end"]);
    });

    it("reads multi-digit numbers", () => {
      expect(kinds(tokenize("10d100"))).toEqual([10, "d", 100, "end"]);
    });

    it("recognizes operators and parentheses", () => {
      expect(kinds(tokenize("(1d4+2)*3/2-1"))).toEqual([
        "(",
        1,
        "d",
        4,
        "+",
        2,
        ")",
        "*",
        3,
        "/",
        2,
        "-",
        1,
        "end",
      ]);
    });

    it("accepts a d without a dice count in front", () => {
      expect(kinds(tokenize("d20"))).toEqual(["d", 20, "end"]);
    });

    it("does not enforce token order (checked by the parser)", () => {
      expect(kinds(tokenize("++d"))).toEqual(["+", "+", "d", "end"]);
    });
  });

  describe("positions", () => {
    it("gives each token its position in the original text", () => {
      expect(tokenize("12d6 + 3").map((token) => token.span)).toEqual([
        { start: 0, end: 2 },
        { start: 2, end: 3 },
        { start: 3, end: 4 },
        { start: 5, end: 6 },
        { start: 7, end: 8 },
        { start: 8, end: 8 },
      ]);
    });
  });

  describe("input tolerance", () => {
    it("ignores spaces", () => {
      expect(kinds(tokenize(" 2 d 6 +  3 "))).toEqual(kinds(tokenize("2d6+3")));
    });

    it("ignores tabs and non-breaking spaces", () => {
      expect(kinds(tokenize("2d6\t+ 3"))).toEqual([2, "d", 6, "+", 3, "end"]);
    });

    it("accepts uppercase D as d", () => {
      expect(kinds(tokenize("2D6"))).toEqual([2, "d", 6, "end"]);
    });

    it("recognizes kh and kl, in lowercase and uppercase", () => {
      expect(kinds(tokenize("4d6kh3"))).toEqual([4, "d", 6, "kh", 3, "end"]);
      expect(kinds(tokenize("2d20KL1"))).toEqual([2, "d", 20, "kl", 1, "end"]);
      expect(kinds(tokenize("2d20Kh"))).toEqual([2, "d", 20, "kh", "end"]);
    });

    it("gives kh a two-character position", () => {
      expect(tokenize("4d6kh3")[3]?.span).toEqual({ start: 3, end: 5 });
    });

    it("recognizes ro, in lowercase and uppercase", () => {
      expect(kinds(tokenize("2d6ro2"))).toEqual([2, "d", 6, "ro", 2, "end"]);
      expect(kinds(tokenize("1d20RO"))).toEqual([1, "d", 20, "ro", "end"]);
      expect(kinds(tokenize("2d20ro1kh1"))).toEqual([2, "d", 20, "ro", 1, "kh", 1, "end"]);
    });
  });

  describe("errors", () => {
    it.each(["#", "h", "!", "x", "é"])('rejects the character "%s"', (char) => {
      const error = errorOf(`1d6${char}`);
      expect(error.code).toBe("UNEXPECTED_CHARACTER");
      expect(error.span).toEqual({ start: 3, end: 4 });
      expect(error.details).toEqual({ character: char, position: 4 });
      expect(error.message).toBe(`Unexpected character "${char}" at position 4.`);
    });

    it("reports an emoji as a single character", () => {
      const error = errorOf("1d6🎲");
      expect(error.code).toBe("UNEXPECTED_CHARACTER");
      expect(error.details.character).toBe("🎲");
      expect(error.span).toEqual({ start: 3, end: 5 });
    });

    it.each(["", "   ", "\t"])("rejects empty input (%j)", (input) => {
      const error = errorOf(input);
      expect(error.code).toBe("EMPTY_EXPRESSION");
      expect(error.message).toBe("The expression is empty.");
    });

    it(`accepts input of ${MAX_EXPRESSION_LENGTH} characters`, () => {
      const input = "1".padEnd(MAX_EXPRESSION_LENGTH, " ");
      expect(() => tokenize(input)).not.toThrow();
    });

    it(`rejects input longer than ${MAX_EXPRESSION_LENGTH} characters`, () => {
      const input = "1".padEnd(MAX_EXPRESSION_LENGTH + 1, " ");
      const error = errorOf(input);
      expect(error.code).toBe("EXPRESSION_TOO_LONG");
      expect(error.details).toEqual({
        length: MAX_EXPRESSION_LENGTH + 1,
        max: MAX_EXPRESSION_LENGTH,
      });
    });

    it("throws a DiceSyntaxError, which is still an Error", () => {
      const error = errorOf("#");
      expect(error).toBeInstanceOf(Error);
      expect(error.name).toBe("DiceSyntaxError");
    });
  });
  describe("incomplete k modifier", () => {
    it.each(["4d6k3", "4d6k", "4d6K3", "4d6kx"])('rejects "%s" and suggests kh or kl', (input) => {
      const error = errorOf(input);
      expect(error.code).toBe("INVALID_MODIFIER");
      expect(error.span).toEqual({ start: 3, end: 4 });
      expect(error.message).toContain('use "kh"');
    });
  });
  describe("incomplete r modifier", () => {
    it.each(["2d6r2", "2d6r", "2d6R1", "2d6rx"])('rejects "%s" and suggests ro', (input) => {
      const error = errorOf(input);
      expect(error.code).toBe("INVALID_MODIFIER");
      expect(error.span).toEqual({ start: 3, end: 4 });
      expect(error.message).toContain('use "ro"');
    });
  });
});
