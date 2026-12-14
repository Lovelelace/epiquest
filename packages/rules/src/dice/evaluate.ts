import type { DiceExpression, DiceNode } from "./ast.js";
import { DiceEvaluationError, type Span } from "./errors.js";
import { formatDiceExpression } from "./format.js";
import type { RollDie } from "./random.js";

/** Result of a dice group: `2d6` → `rolls: [3, 5]`, `subtotal: 8`. */
export interface DiceGroupRoll {
  count: number;
  sides: number;
  /** Final value of each die, in roll order (after any reroll). */
  rolls: number[];
  /** For each die, in the same order: its first value if it was rerolled (`ro`), otherwise `null`. */
  rerolledFrom: (number | null)[];
  /** For each die, in the same order: true if it counts toward the subtotal (`kh`, `kl`). */
  kept: boolean[];
  /** Sum of the kept dice. */
  subtotal: number;
  /** Position of the group in the entered text. */
  span: Span;
}

/** Complete result of a roll. */
export interface DiceEvaluation {
  total: number;
  /** One item per dice group, in the order they appear in the expression. */
  groups: DiceGroupRoll[];
}

/** Avoids getting -0 (for example 0 * (-1)), which would display as 0 but break comparisons. */
const normalize = (value: number): number => (value === 0 ? 0 : value);

/**
 * Rolls the dice of a parsed expression and computes the total.
 *
 * - Dice are rolled in text order, left to right.
 * - With `ro`, each die that is too low is rerolled only once, right after it is rolled; the
 *   new value is kept, even if it is just as low.
 * - With `kh` or `kl`, only the kept dice count toward the group subtotal (after rerolls).
 * - Division rounds down, as in the game: `7 / 2` is 3, `-7 / 2` is -4.
 *
 * @throws DiceEvaluationError `DIVISION_BY_ZERO` if a divisor is 0.
 * @throws RangeError if `rollDie` returns an impossible value for the rolled die.
 */
export function evaluateDiceExpression(
  expression: DiceExpression,
  rollDie: RollDie,
): DiceEvaluation {
  const groups: DiceGroupRoll[] = [];

  const evaluate = (node: DiceExpression): number => {
    switch (node.type) {
      case "number":
        return node.value;

      case "dice": {
        const group = rollGroup(node, rollDie);
        groups.push(group);
        return group.subtotal;
      }

      case "negate":
        return normalize(-evaluate(node.operand));

      case "binary": {
        const left = evaluate(node.left);
        const right = evaluate(node.right);
        switch (node.operator) {
          case "+":
            return left + right;
          case "-":
            return left - right;
          case "*":
            return normalize(left * right);
          case "/":
            if (right === 0) {
              throw divisionByZero(node.right);
            }
            return normalize(Math.floor(left / right));
        }
      }
    }
  };

  const total = evaluate(expression);
  return { total, groups };
}

function rollGroup(node: DiceNode, rollDie: RollDie): DiceGroupRoll {
  const rollOne = (): number => {
    const value = rollDie(node.sides);
    if (!Number.isInteger(value) || value < 1 || value > node.sides) {
      throw new RangeError(`Invalid die: ${value} (expected: integer from 1 to ${node.sides})`);
    }
    return value;
  };

  const rolls: number[] = [];
  const rerolledFrom: (number | null)[] = [];
  for (let i = 0; i < node.count; i += 1) {
    const first = rollOne();
    // Single reroll: the new value is kept, even if it is just as low.
    if (node.reroll && first <= node.reroll.threshold) {
      rerolledFrom.push(first);
      rolls.push(rollOne());
    } else {
      rerolledFrom.push(null);
      rolls.push(first);
    }
  }
  const kept = keptDice(rolls, node);
  return {
    count: node.count,
    sides: node.sides,
    rolls,
    rerolledFrom,
    kept,
    subtotal: rolls.reduce((sum, value, index) => (kept[index] ? sum + value : sum), 0),
    span: node.span,
  };
}

/**
 * Tells which dice count. Without a modifier, all of them. With `kh` or `kl`, the N highest or
 * lowest; on equal values, the die rolled first is kept first.
 */
function keptDice(rolls: number[], node: DiceNode): boolean[] {
  const { keep } = node;
  if (!keep) {
    return rolls.map(() => true);
  }
  const direction = keep.mode === "highest" ? -1 : 1;
  const order = rolls
    .map((value, index) => ({ value, index }))
    .sort((a, b) => direction * (a.value - b.value) || a.index - b.index);
  const keptIndexes = new Set(order.slice(0, keep.count).map((die) => die.index));
  return rolls.map((_, index) => keptIndexes.has(index));
}

/** Error thrown when a divisor is 0 (also used by the probability computation). */
export function divisionByZero(divisor: DiceExpression): DiceEvaluationError {
  const text = formatDiceExpression(divisor);
  const position = divisor.span.start + 1;
  return new DiceEvaluationError(
    "DIVISION_BY_ZERO",
    `Division by zero: the divisor "${text}" is 0 (position ${position}).`,
    divisor.span,
    { divisor: text, position },
  );
}
