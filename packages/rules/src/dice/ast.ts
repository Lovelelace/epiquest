import type { Span } from "./errors.js";
import type { DieSize } from "./limits.js";

/** "Keep" modifier: `kh3` keeps the 3 highest dice, `kl1` the lowest one. */
export interface KeepModifier {
  mode: "highest" | "lowest";
  count: number;
  span: Span;
}

/** "Reroll once" modifier: `ro2` rerolls once each die that shows 1 or 2. */
export interface RerollModifier {
  /** Highest rerolled value: dice from 1 to `threshold` are rerolled. */
  threshold: number;
  span: Span;
}

/** Group of identical dice: `2d6`, `d20` (read as `1d20`), `4d6kh3`, `2d6ro2`. */
export interface DiceNode {
  type: "dice";
  count: number;
  sides: DieSize;
  /** Absent when no die is rerolled. */
  reroll?: RerollModifier;
  /** Absent when every die counts. */
  keep?: KeepModifier;
  span: Span;
}

/** Integer constant: `3`. */
export interface NumberNode {
  type: "number";
  value: number;
  span: Span;
}

export type BinaryOperator = "+" | "-" | "*" | "/";

/** Operation between two subexpressions: `1d6 + 3`, `2 * 1d4`. */
export interface BinaryNode {
  type: "binary";
  operator: BinaryOperator;
  left: DiceExpression;
  right: DiceExpression;
  span: Span;
}

/** Negation of a subexpression: `-1d4`, `-(1d6 + 2)`. */
export interface NegateNode {
  type: "negate";
  operand: DiceExpression;
  span: Span;
}

/**
 * Syntax tree of a dice expression. The position (`span`) of a parenthesized subexpression
 * includes its parentheses.
 */
export type DiceExpression = DiceNode | NumberNode | BinaryNode | NegateNode;
