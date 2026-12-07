import type { RolledDie, RollResult } from "../character/checks.js";
import type { DiceExpression } from "./ast.js";
import type { DiceEvaluation } from "./evaluate.js";
import { formatDiceExpression } from "./format.js";

/**
 * Vrai si l'expression est une somme de dés et de constantes, où chaque dé compte
 * positivement : `1d20 + 5`, `2d6 + 1d4 - 1`, `-2 + 1d6`. Le total vaut alors toujours la
 * somme des dés plus un modificateur, ce que suppose le format `RollResult`.
 */
function isSimpleRoll(node: DiceExpression, positive = true): boolean {
  switch (node.type) {
    case "number":
      return true;
    case "dice":
      // Un dé écarté (kh, kl) n'a pas sa place dans « dés + modificateur » : il serait perdu.
      // Un dé relancé (ro) y a sa place : seule sa valeur finale compte.
      return positive && !node.keep;
    case "negate":
      return node.operand.type === "number";
    case "binary":
      if (node.operator === "+") {
        return isSimpleRoll(node.left, positive) && isSimpleRoll(node.right, positive);
      }
      if (node.operator === "-") {
        return isSimpleRoll(node.left, positive) && isSimpleRoll(node.right, !positive);
      }
      return false;
  }
}

/**
 * Convertit un jet au format `RollResult` (dés, modificateur, total), utilisé par les jets de
 * personnage et enregistré en base.
 *
 * @returns `null` si l'expression n'est pas une simple somme de dés et de constantes
 * (`2d6 * 2`, `1d6 / 2`, `10 - 1d4`…), ou si elle écarte des dés (`2d20kh1`) : son résultat ne
 * se résume pas à « dés + modificateur ».
 */
export function toRollResult(
  expression: DiceExpression,
  evaluation: DiceEvaluation,
): RollResult | null {
  if (!isSimpleRoll(expression)) {
    return null;
  }
  const dice: RolledDie[] = evaluation.groups.flatMap((group) =>
    group.rolls.map((value) => ({ sides: group.sides, value })),
  );
  const diceSum = dice.reduce((sum, die) => sum + die.value, 0);
  return {
    expression: formatDiceExpression(expression),
    dice,
    modifier: evaluation.total - diceSum,
    total: evaluation.total,
  };
}
