import type { BinaryOperator, DiceExpression, DiceNode } from "./ast.js";

/** Rendering of a dice group: `2d6` by default, `2d6 [3, 5]` in the detail of a roll. */
export type DiceRenderer = (node: DiceNode) => string;

/** Canonical notation of a dice group: `2d6`, `4d6kh3`, `2d6ro2`, `2d20ro1kh1`. */
export function diceNotation(node: DiceNode): string {
  const reroll = node.reroll ? `ro${node.reroll.threshold}` : "";
  const keep = node.keep ? `${node.keep.mode === "highest" ? "kh" : "kl"}${node.keep.count}` : "";
  return `${node.count}d${node.sides}${reroll}${keep}`;
}

const plainDice: DiceRenderer = diceNotation;

/** Precedence of a node: the higher it is, the more tightly it binds to its neighbors. */
function precedence(node: DiceExpression): number {
  switch (node.type) {
    case "binary":
      return binaryPrecedence(node.operator);
    case "negate":
      return 3;
    case "dice":
    case "number":
      return 4;
  }
}

function binaryPrecedence(operator: BinaryOperator): number {
  return operator === "+" || operator === "-" ? 1 : 2;
}

/**
 * Writes an expression in its canonical form: `d20` becomes `1d20`, `2D6+3` becomes
 * `2d6 + 3`, and only the necessary parentheses are kept. This is the form stored in the
 * history and shown to players. Parsing the produced text again gives the same tree.
 */
export function formatDiceExpression(node: DiceExpression): string {
  return formatWith(node, plainDice);
}

/**
 * Same formatting as `formatDiceExpression`, with a custom rendering of dice groups. Groups are
 * visited in text order, as during evaluation.
 */
export function formatWith(node: DiceExpression, renderDice: DiceRenderer): string {
  return format(node, true, renderDice);
}

/**
 * @param leading true if the node is at the start of an expression or right after "(": the only
 * place where the parser accepts a unary minus without parentheses.
 */
function format(node: DiceExpression, leading: boolean, renderDice: DiceRenderer): string {
  switch (node.type) {
    case "dice":
      return renderDice(node);

    case "number":
      return String(node.value);

    case "negate": {
      const operand =
        precedence(node.operand) === 4
          ? format(node.operand, false, renderDice)
          : `(${format(node.operand, true, renderDice)})`;
      return leading ? `-${operand}` : `(-${operand})`;
    }

    case "binary": {
      const own = binaryPrecedence(node.operator);
      // On the left, equal precedence needs no parentheses (read left to right);
      // on the right, it does: 10 - (2 - 3) is not 10 - 2 - 3.
      const left =
        precedence(node.left) < own
          ? `(${format(node.left, true, renderDice)})`
          : format(node.left, leading, renderDice);
      const right =
        precedence(node.right) <= own
          ? `(${format(node.right, true, renderDice)})`
          : format(node.right, false, renderDice);
      return `${left} ${node.operator} ${right}`;
    }
  }
}
