import type { DiceExpression, DiceNode } from "./ast.js";
import { DiceEvaluationError, type Span } from "./errors.js";
import { formatDiceExpression } from "./format.js";
import type { RollDie } from "./random.js";

/** Résultat d'un groupe de dés : `2d6` → `rolls: [3, 5]`, `subtotal: 8`. */
export interface DiceGroupRoll {
  count: number;
  sides: number;
  /** Valeur de chaque dé, dans l'ordre du tirage. */
  rolls: number[];
  subtotal: number;
  /** Position du groupe dans le texte saisi. */
  span: Span;
}

/** Résultat complet d'un jet. */
export interface DiceEvaluation {
  total: number;
  /** Un élément par groupe de dés, dans l'ordre où ils apparaissent dans l'expression. */
  groups: DiceGroupRoll[];
}

/** Évite d'obtenir -0 (par exemple 0 * (-1)), qui s'afficherait comme 0 mais fausserait les comparaisons. */
const normalize = (value: number): number => (value === 0 ? 0 : value);

/**
 * Lance les dés d'une expression analysée et calcule le total.
 *
 * - Les dés sont lancés dans l'ordre du texte, de gauche à droite.
 * - La division est arrondie à l'entier inférieur, comme dans le jeu : `7 / 2` vaut 3,
 *   `-7 / 2` vaut -4.
 *
 * @throws DiceEvaluationError `DIVISION_BY_ZERO` si un diviseur vaut 0.
 * @throws RangeError si `rollDie` renvoie une valeur impossible pour le dé lancé.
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
  const rolls = Array.from({ length: node.count }, () => {
    const value = rollDie(node.sides);
    if (!Number.isInteger(value) || value < 1 || value > node.sides) {
      throw new RangeError(`Dé invalide : ${value} (attendu : entier de 1 à ${node.sides})`);
    }
    return value;
  });
  return {
    count: node.count,
    sides: node.sides,
    rolls,
    subtotal: rolls.reduce((sum, value) => sum + value, 0),
    span: node.span,
  };
}

function divisionByZero(divisor: DiceExpression): DiceEvaluationError {
  const text = formatDiceExpression(divisor);
  const position = divisor.span.start + 1;
  return new DiceEvaluationError(
    "DIVISION_BY_ZERO",
    `Division par zéro : le diviseur « ${text} » vaut 0 (position ${position}).`,
    divisor.span,
    { divisor: text, position },
  );
}
