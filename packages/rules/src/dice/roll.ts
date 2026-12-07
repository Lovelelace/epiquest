import type { RollResult } from "../character/checks.js";
import { evaluateDiceExpression, type DiceGroupRoll } from "./evaluate.js";
import { diceNotation, formatDiceExpression, formatWith } from "./format.js";
import { parseDiceExpression } from "./parser.js";
import type { RollDie } from "./random.js";
import { toRollResult } from "./roll-result.js";

/** Jet complet, prêt à être enregistré dans l'historique et affiché. */
export interface DiceRoll {
  /** Forme canonique de l'expression : `2D6+3` devient `2d6 + 3`. */
  expression: string;
  total: number;
  /** Un élément par groupe de dés, dans l'ordre du texte. */
  groups: DiceGroupRoll[];
  /** Détail lisible du jet : `2d6 [3, 5] + 3 = 11`, `4d6kh3 [6, (1), 5, 4] = 15`, `2d6ro2 [1→5, 4] = 9`. */
  detail: string;
  /** Le jet au format `RollResult`, ou `null` si ce n'est pas une somme de dés et de constantes. */
  rollResult: RollResult | null;
}

/**
 * Analyse une expression, lance ses dés et met le résultat en forme, en une seule fois.
 *
 * @throws DiceSyntaxError si l'expression est invalide.
 * @throws DiceEvaluationError si le jet est impossible (division par zéro).
 */
export function rollDice(input: string, rollDie: RollDie): DiceRoll {
  const tree = parseDiceExpression(input);
  const evaluation = evaluateDiceExpression(tree, rollDie);

  // Les groupes sont écrits dans l'ordre du texte, celui de l'évaluation.
  const pending = [...evaluation.groups];
  const withRolls = formatWith(tree, (node) => {
    const group = pending.shift();
    if (!group) {
      return diceNotation(node);
    }
    // Une relance s'écrit « avant→après » : [1→5, 4]. Un dé écarté est entre parenthèses : [6, (1)].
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
    rollResult: toRollResult(tree, evaluation),
  };
}
