import type {
  BinaryOperator,
  DiceExpression,
  DiceNode,
  KeepModifier,
  RerollModifier,
} from "./ast.js";
import { DiceSyntaxError } from "./errors.js";
import { DIE_SIZES, isDieSize, MAX_CONSTANT, MAX_DICE_PER_GROUP } from "./limits.js";
import { tokenize, type Token } from "./tokenizer.js";

const ALLOWED_DICE = DIE_SIZES.map((sides) => `d${sides}`).join(", ");

const EXPECTED_OPERAND = "expected a number, a die or a parenthesis";
const EXPECTED_OPERATOR = "expected an operator (+, -, * or /)";
const EXPECTED_OPERAND_NOT_NEGATION = `${EXPECTED_OPERAND} (for a negative value, use parentheses: "2 * (-1)")`;

/**
 * Parses a dice expression and returns its syntax tree.
 *
 * Grammar, from lowest to highest precedence:
 *
 * ```text
 * expression = term { ("+" | "-") term }
 * term       = signed { ("*" | "/") signed }
 * signed     = [ "-" ] primary         unary minus is only allowed at the start of an expression
 *                                      or right after "(": `-1d4`, `2 * (-1)`
 * primary    = dice | number | "(" expression ")"
 * dice       = [ number ] "d" number [ reroll ] [ keep ]
 * reroll     = "ro" [ number ]            reroll once the dice from 1 to N (1 by default)
 * keep       = ("kh" | "kl") [ number ]   keep the highest / the lowest (1 by default)
 * ```
 *
 * Operations with the same precedence are read left to right: `10 - 2 - 3` is
 * `(10 - 2) - 3`.
 *
 * @throws DiceSyntaxError if the expression is invalid, with the position of the error.
 */
export function parseDiceExpression(input: string): DiceExpression {
  return new Parser(input).parse();
}

class Parser {
  private readonly tokens: Token[];
  /** Last token of the list, always of kind "end". */
  private readonly endToken: Token;
  private index = 0;

  constructor(private readonly input: string) {
    this.tokens = tokenize(input);
    this.endToken = this.tokens[this.tokens.length - 1] ?? {
      kind: "end",
      span: { start: input.length, end: input.length },
    };
  }

  parse(): DiceExpression {
    const expression = this.parseExpression();
    const next = this.peek();
    if (next.kind === ")") {
      throw new DiceSyntaxError(
        "UNMATCHED_CLOSING_PARENTHESIS",
        `Extra closing parenthesis at position ${next.span.start + 1}.`,
        next.span,
        { position: next.span.start + 1 },
      );
    }
    if (next.kind !== "end") {
      throw this.unexpected(next, EXPECTED_OPERATOR);
    }
    return expression;
  }

  /** expression = term { ("+" | "-") term } */
  private parseExpression(): DiceExpression {
    let left = this.parseTerm(true);
    let next = this.peek();
    while (next.kind === "+" || next.kind === "-") {
      const operator: BinaryOperator = next.kind;
      this.advance();
      const right = this.parseTerm(false);
      left = this.binary(operator, left, right);
      next = this.peek();
    }
    return left;
  }

  /** term = signed { ("*" | "/") signed } */
  private parseTerm(negationAllowed: boolean): DiceExpression {
    let left = this.parseSigned(negationAllowed);
    let next = this.peek();
    while (next.kind === "*" || next.kind === "/") {
      const operator: BinaryOperator = next.kind;
      this.advance();
      const right = this.parseSigned(false);
      left = this.binary(operator, left, right);
      next = this.peek();
    }
    return left;
  }

  /** signed = [ "-" ] primary */
  private parseSigned(negationAllowed: boolean): DiceExpression {
    const token = this.peek();
    if (token.kind !== "-") {
      return this.parsePrimary();
    }
    if (!negationAllowed) {
      throw this.unexpected(token, EXPECTED_OPERAND_NOT_NEGATION);
    }
    this.advance();
    const afterSign = this.peek();
    if (afterSign.kind === "-") {
      throw this.unexpected(afterSign, EXPECTED_OPERAND_NOT_NEGATION);
    }
    const operand = this.parsePrimary();
    return { type: "negate", operand, span: { start: token.span.start, end: operand.span.end } };
  }

  /** primary = dice | number | "(" expression ")" */
  private parsePrimary(): DiceExpression {
    const token = this.peek();

    if (token.kind === "(") {
      this.advance();
      const inner = this.parseExpression();
      const closing = this.peek();
      if (closing.kind !== ")") {
        if (closing.kind !== "end") {
          throw this.unexpected(closing, EXPECTED_OPERATOR);
        }
        throw new DiceSyntaxError(
          "MISSING_CLOSING_PARENTHESIS",
          `The parenthesis opened at position ${token.span.start + 1} is not closed.`,
          token.span,
          { position: token.span.start + 1 },
        );
      }
      this.advance();
      return { ...inner, span: { start: token.span.start, end: closing.span.end } };
    }

    if (token.kind === "d") {
      this.advance();
      return this.parseDice(1, token, token.span.start);
    }

    if (token.kind === "number") {
      this.advance();
      const next = this.peek();
      if (next.kind === "d") {
        this.advance();
        return this.parseDice(token.value, next, token.span.start, token);
      }
      if (token.value > MAX_CONSTANT) {
        throw new DiceSyntaxError(
          "NUMBER_TOO_LARGE",
          `Constant too large: ${token.value} (maximum ${MAX_CONSTANT}).`,
          token.span,
          { value: token.value, max: MAX_CONSTANT },
        );
      }
      return { type: "number", value: token.value, span: token.span };
    }

    if (token.kind === "end") {
      const previous = this.tokens[this.index - 1];
      const after = previous ? ` after "${this.text(previous)}"` : "";
      throw new DiceSyntaxError(
        "UNEXPECTED_END",
        `The expression is incomplete: ${EXPECTED_OPERAND}${after}.`,
        token.span,
        previous ? { after: this.text(previous) } : {},
      );
    }

    throw this.unexpected(token, EXPECTED_OPERAND);
  }

  private binary(
    operator: BinaryOperator,
    left: DiceExpression,
    right: DiceExpression,
  ): DiceExpression {
    return {
      type: "binary",
      operator,
      left,
      right,
      span: { start: left.span.start, end: right.span.end },
    };
  }

  /** Reads the number of sides after the "d" and checks the dice group. */
  private parseDice(count: number, dToken: Token, start: number, countToken?: Token): DiceNode {
    const sidesToken = this.peek();
    if (sidesToken.kind !== "number") {
      throw new DiceSyntaxError(
        "MISSING_DIE_SIZE",
        `Missing number of sides after "d" at position ${dToken.span.start + 1}.`,
        { start, end: dToken.span.end },
        { position: dToken.span.start + 1 },
      );
    }
    this.advance();

    if (countToken && count < 1) {
      throw new DiceSyntaxError(
        "INVALID_DICE_COUNT",
        `The number of dice must be at least 1 (position ${countToken.span.start + 1}).`,
        countToken.span,
        { count, position: countToken.span.start + 1 },
      );
    }
    if (countToken && count > MAX_DICE_PER_GROUP) {
      throw new DiceSyntaxError(
        "TOO_MANY_DICE",
        `Too many dice: ${count} (maximum ${MAX_DICE_PER_GROUP} per group).`,
        countToken.span,
        { count, max: MAX_DICE_PER_GROUP },
      );
    }

    const sides = sidesToken.value;
    if (!isDieSize(sides)) {
      throw new DiceSyntaxError(
        "INVALID_DIE_SIZE",
        `There is no ${sides}-sided die (position ${sidesToken.span.start + 1}). Allowed dice: ${ALLOWED_DICE}.`,
        sidesToken.span,
        { sides, allowed: ALLOWED_DICE, position: sidesToken.span.start + 1 },
      );
    }

    const reroll = this.parseReroll(sides);
    const keep = this.parseKeep(count);
    const misplaced = this.peek();
    if (keep && misplaced.kind === "ro") {
      throw this.unexpected(
        misplaced,
        '"ro" goes before "kh" or "kl", because rerolls happen before keeping (for example 2d20ro1kh1)',
      );
    }
    const end = keep?.span.end ?? reroll?.span.end ?? sidesToken.span.end;
    return {
      type: "dice",
      count,
      sides,
      ...(reroll ? { reroll } : {}),
      ...(keep ? { keep } : {}),
      span: { start, end },
    };
  }

  /** reroll = "ro" [ number ]; without a number, only 1s are rerolled. */
  private parseReroll(sides: number): RerollModifier | undefined {
    const token = this.peek();
    if (token.kind !== "ro") {
      return undefined;
    }
    this.advance();

    const thresholdToken = this.peek();
    if (thresholdToken.kind !== "number") {
      return { threshold: 1, span: token.span };
    }
    this.advance();

    const threshold = thresholdToken.value;
    const span = { start: token.span.start, end: thresholdToken.span.end };
    if (threshold < 1 || threshold >= sides) {
      throw new DiceSyntaxError(
        "INVALID_REROLL_THRESHOLD",
        `Impossible reroll value: ${threshold} on a ${sides}-sided die (position ${thresholdToken.span.start + 1}). It must be from 1 to ${sides - 1}.`,
        span,
        { threshold, sides, position: thresholdToken.span.start + 1 },
      );
    }
    return { threshold, span };
  }

  /** keep = ("kh" | "kl") [ number ]; without a number, a single die is kept. */
  private parseKeep(diceCount: number): KeepModifier | undefined {
    const token = this.peek();
    if (token.kind !== "kh" && token.kind !== "kl") {
      return undefined;
    }
    this.advance();
    const mode = token.kind === "kh" ? "highest" : "lowest";

    const countToken = this.peek();
    if (countToken.kind !== "number") {
      return { mode, count: 1, span: token.span };
    }
    this.advance();

    const keep = countToken.value;
    const span = { start: token.span.start, end: countToken.span.end };
    if (keep < 1) {
      throw new DiceSyntaxError(
        "INVALID_KEEP_COUNT",
        `At least 1 die must be kept (position ${countToken.span.start + 1}).`,
        span,
        { keep, dice: diceCount, position: countToken.span.start + 1 },
      );
    }
    if (keep > diceCount) {
      throw new DiceSyntaxError(
        "INVALID_KEEP_COUNT",
        `Cannot keep ${keep} dice out of ${diceCount} rolled (position ${countToken.span.start + 1}).`,
        span,
        { keep, dice: diceCount, position: countToken.span.start + 1 },
      );
    }
    return { mode, count: keep, span };
  }

  private unexpected(token: Token, expected: string): DiceSyntaxError {
    const text = this.text(token);
    const position = token.span.start + 1;
    return new DiceSyntaxError(
      "UNEXPECTED_TOKEN",
      `Unexpected "${text}" at position ${position}: ${expected}.`,
      token.span,
      { token: text, position },
    );
  }

  private peek(): Token {
    return this.tokens[this.index] ?? this.endToken;
  }

  private advance(): void {
    if (this.index < this.tokens.length - 1) {
      this.index += 1;
    }
  }

  /** Original text of a token, as entered (for example "D" rather than "d"). */
  private text(token: Token): string {
    return this.input.slice(token.span.start, token.span.end);
  }
}
