/** Position in the entered text: start (inclusive) and end (exclusive) index, from 0. */
export interface Span {
  start: number;
  end: number;
}

/**
 * Stable error codes (CODE-16). The UI translates the message from the code and the details;
 * the English error message serves as the default text and for logs.
 */
export type DiceSyntaxErrorCode =
  | "EMPTY_EXPRESSION"
  | "EXPRESSION_TOO_LONG"
  | "UNEXPECTED_CHARACTER"
  | "UNEXPECTED_TOKEN"
  | "UNEXPECTED_END"
  | "MISSING_CLOSING_PARENTHESIS"
  | "UNMATCHED_CLOSING_PARENTHESIS"
  | "MISSING_DIE_SIZE"
  | "INVALID_DIE_SIZE"
  | "INVALID_DICE_COUNT"
  | "TOO_MANY_DICE"
  | "NUMBER_TOO_LARGE"
  | "INVALID_MODIFIER"
  | "INVALID_KEEP_COUNT"
  | "INVALID_REROLL_THRESHOLD";

export type DiceSyntaxErrorDetails = Readonly<Record<string, string | number>>;

/** Input error in a dice expression, located in the entered text. */
export class DiceSyntaxError extends Error {
  override readonly name = "DiceSyntaxError";

  constructor(
    readonly code: DiceSyntaxErrorCode,
    message: string,
    /** Offending part of the text, so the UI can highlight it. */
    readonly span: Span,
    readonly details: DiceSyntaxErrorDetails = {},
  ) {
    super(message);
  }
}

/** Stable error codes for evaluating an already parsed expression. */
export type DiceEvaluationErrorCode = "DIVISION_BY_ZERO";

/** Error raised during a roll, located in the entered text. */
export class DiceEvaluationError extends Error {
  override readonly name = "DiceEvaluationError";

  constructor(
    readonly code: DiceEvaluationErrorCode,
    message: string,
    /** Offending part of the text, so the UI can highlight it. */
    readonly span: Span,
    readonly details: DiceSyntaxErrorDetails = {},
  ) {
    super(message);
  }
}
