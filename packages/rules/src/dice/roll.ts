import { evaluateDiceExpression, type DiceGroupRoll } from "./evaluate.js";
import { diceNotation, formatDiceExpression, formatWith } from "./format.js";
import { parseDiceExpression } from "./parser.js";
import type { RollDie } from "./random.js";

/** Complete roll, ready to be stored in the history and displayed. */
export interface DiceRoll {
  /** Canonical form of the expression: `2D6+3` becomes `2d6 + 3`. */
  expression: string;
  total: number;
  /** One item per dice group, in text order. */
  groups: DiceGroupRoll[];
  /** Readable detail of the roll: `2d6 [3, 5] + 3 = 11`, `4d6kh3 [6, (1), 5, 4] = 15`, `2d6ro2 [1→5, 4] = 9`. */
  detail: string;
}

/**
 * Parses an expression, rolls its dice and formats the result, all in one go.
 *
 * @throws DiceSyntaxError if the expression is invalid.
 * @throws DiceEvaluationError if the roll is impossible (division by zero).
 */
export function rollDice(input: string, rollDie: RollDie): DiceRoll {
  const tree = parseDiceExpression(input);
  const evaluation = evaluateDiceExpression(tree, rollDie);

  // Groups are written in text order, which is the evaluation order.
  const pending = [...evaluation.groups];
  const withRolls = formatWith(tree, (node) => {
    const group = pending.shift();
    if (!group) {
      return diceNotation(node);
    }
    // A reroll is written "before→after": [1→5, 4]. A dropped die is in parentheses: [6, (1)].
    const rolls = group.rolls.map((value, index) => {
      const from = group.rerolledFrom[index];
      const text = from === null || from === undefined ? `${value}` : `${from}→${value}`;
      return group.kept[index] ? text : `(${text})`;
    });
    return `${diceNotation(node)} [${rolls.join(", ")}]`;
  });

  return {
    expression: formatDiceExpression(tree),
    total: evaluation.total,
    groups: evaluation.groups,
    detail: `${withRolls} = ${evaluation.total}`,
  };
}
