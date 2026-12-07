import type { Span } from "./errors.js";
import type { DieSize } from "./limits.js";

/** Modificateur « garder » : `kh3` garde les 3 dés les plus hauts, `kl1` le plus bas. */
export interface KeepModifier {
  mode: "highest" | "lowest";
  count: number;
  span: Span;
}

/** Groupe de dés identiques : `2d6`, `d20` (compris comme `1d20`), `4d6kh3`. */
export interface DiceNode {
  type: "dice";
  count: number;
  sides: DieSize;
  /** Absent quand tous les dés comptent. */
  keep?: KeepModifier;
  span: Span;
}

/** Constante entière : `3`. */
export interface NumberNode {
  type: "number";
  value: number;
  span: Span;
}

export type BinaryOperator = "+" | "-" | "*" | "/";

/** Opération entre deux sous-expressions : `1d6 + 3`, `2 * 1d4`. */
export interface BinaryNode {
  type: "binary";
  operator: BinaryOperator;
  left: DiceExpression;
  right: DiceExpression;
  span: Span;
}

/** Opposé d'une sous-expression : `-1d4`, `-(1d6 + 2)`. */
export interface NegateNode {
  type: "negate";
  operand: DiceExpression;
  span: Span;
}

/**
 * Arbre syntaxique d'une expression de dés. La position (`span`) d'une sous-expression entre
 * parenthèses inclut ses parenthèses.
 */
export type DiceExpression = DiceNode | NumberNode | BinaryNode | NegateNode;
