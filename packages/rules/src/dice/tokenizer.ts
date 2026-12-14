import { DiceSyntaxError, type Span } from "./errors.js";
import { MAX_EXPRESSION_LENGTH } from "./limits.js";

export type SymbolKind = "d" | "+" | "-" | "*" | "/" | "(" | ")";

/** Modifiers: `kh` and `kl` (keep highest, keep lowest), `ro` (reroll once). */
export type ModifierKind = "kh" | "kl" | "ro";

/** Unit of the notation, with its position in the entered text. */
export type Token =
  | { kind: "number"; value: number; span: Span }
  | { kind: SymbolKind; span: Span }
  | { kind: ModifierKind; span: Span }
  | { kind: "end"; span: Span };

const SYMBOLS: Readonly<Record<string, SymbolKind>> = {
  d: "d",
  D: "d",
  "+": "+",
  "-": "-",
  "*": "*",
  "/": "/",
  "(": "(",
  ")": ")",
};

const isDigit = (char: string): boolean => char >= "0" && char <= "9";
const isWhitespace = (char: string): boolean => /\s/u.test(char);

/**
 * Splits a dice expression into tokens. Whitespace is ignored, and uppercase is the same as
 * lowercase for `d`, `kh`, `kl` and `ro`.
 * The list always ends with an `end` token. Token order is not checked here: that is the
 * parser's job.
 *
 * @throws DiceSyntaxError if the input is empty, too long or contains an unknown character.
 */
export function tokenize(input: string): Token[] {
  if (input.length > MAX_EXPRESSION_LENGTH) {
    throw new DiceSyntaxError(
      "EXPRESSION_TOO_LONG",
      `The expression is too long: ${input.length} characters (maximum ${MAX_EXPRESSION_LENGTH}).`,
      { start: MAX_EXPRESSION_LENGTH, end: input.length },
      { length: input.length, max: MAX_EXPRESSION_LENGTH },
    );
  }
  if (input.trim() === "") {
    throw new DiceSyntaxError("EMPTY_EXPRESSION", "The expression is empty.", {
      start: 0,
      end: input.length,
    });
  }

  const tokens: Token[] = [];
  let index = 0;

  while (index < input.length) {
    // A whole character, even outside the Unicode Basic Multilingual Plane (an emoji, for example).
    const char = String.fromCodePoint(input.codePointAt(index) ?? 0);

    if (isWhitespace(char)) {
      index += char.length;
      continue;
    }

    if (isDigit(char)) {
      const start = index;
      while (index < input.length && isDigit(input.charAt(index))) {
        index += 1;
      }
      tokens.push({
        kind: "number",
        value: Number(input.slice(start, index)),
        span: { start, end: index },
      });
      continue;
    }

    if (char === "k" || char === "K") {
      const next = input.charAt(index + 1).toLowerCase();
      if (next === "h" || next === "l") {
        tokens.push({ kind: next === "h" ? "kh" : "kl", span: { start: index, end: index + 2 } });
        index += 2;
        continue;
      }
      throw new DiceSyntaxError(
        "INVALID_MODIFIER",
        `Incomplete modifier "${char}" at position ${index + 1}: use "kh" to keep the highest dice or "kl" to keep the lowest (for example 4d6kh3).`,
        { start: index, end: index + 1 },
        { modifier: char, position: index + 1 },
      );
    }

    if (char === "r" || char === "R") {
      if (input.charAt(index + 1).toLowerCase() === "o") {
        tokens.push({ kind: "ro", span: { start: index, end: index + 2 } });
        index += 2;
        continue;
      }
      throw new DiceSyntaxError(
        "INVALID_MODIFIER",
        `Incomplete modifier "${char}" at position ${index + 1}: use "ro" to reroll low dice once (for example 2d6ro2).`,
        { start: index, end: index + 1 },
        { modifier: char, position: index + 1 },
      );
    }

    const symbol = SYMBOLS[char];
    if (symbol) {
      tokens.push({ kind: symbol, span: { start: index, end: index + 1 } });
      index += 1;
      continue;
    }

    throw new DiceSyntaxError(
      "UNEXPECTED_CHARACTER",
      `Unexpected character "${char}" at position ${index + 1}.`,
      { start: index, end: index + char.length },
      { character: char, position: index + 1 },
    );
  }

  tokens.push({ kind: "end", span: { start: input.length, end: input.length } });
  return tokens;
}
