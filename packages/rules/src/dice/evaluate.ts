import type { DiceExpression, DiceNode } from "./ast.js";
import { DiceEvaluationError, type Span } from "./errors.js";
import { formatDiceExpression } from "./format.js";
import type { RollDie } from "./random.js";

/** Résultat d'un groupe de dés : `2d6` → `rolls: [3, 5]`, `subtotal: 8`. */
export interface DiceGroupRoll {
  count: number;
  sides: number;
  /** Valeur finale de chaque dé, dans l'ordre du tirage (après une éventuelle relance). */
  rolls: number[];
  /** Pour chaque dé, dans le même ordre : sa première valeur s'il a été relancé (`ro`), sinon `null`. */
  rerolledFrom: (number | null)[];
  /** Pour chaque dé, dans le même ordre : vrai s'il compte dans le sous-total (`kh`, `kl`). */
  kept: boolean[];
  /** Somme des dés gardés. */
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
 * - Avec `ro`, chaque dé trop faible est relancé une seule fois, aussitôt après son tirage ; la
 *   nouvelle valeur est gardée, même si elle est aussi faible.
 * - Avec `kh` ou `kl`, seuls les dés gardés comptent dans le sous-total du groupe (après les
 *   relances).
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
  const rollOne = (): number => {
    const value = rollDie(node.sides);
    if (!Number.isInteger(value) || value < 1 || value > node.sides) {
      throw new RangeError(`Dé invalide : ${value} (attendu : entier de 1 à ${node.sides})`);
    }
    return value;
  };

  const rolls: number[] = [];
  const rerolledFrom: (number | null)[] = [];
  for (let i = 0; i < node.count; i += 1) {
    const first = rollOne();
    // Relance unique : la nouvelle valeur est gardée, même si elle est aussi faible.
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
 * Indique quels dés comptent. Sans modificateur, tous. Avec `kh` ou `kl`, les N plus hauts ou
 * plus bas ; à valeur égale, le dé tiré en premier est gardé en premier.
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

/** Erreur levée quand un diviseur vaut 0 (utilisée aussi par le calcul des probabilités). */
export function divisionByZero(divisor: DiceExpression): DiceEvaluationError {
  const text = formatDiceExpression(divisor);
  const position = divisor.span.start + 1;
  return new DiceEvaluationError(
    "DIVISION_BY_ZERO",
    `Division par zéro : le diviseur « ${text} » vaut 0 (position ${position}).`,
    divisor.span,
    { divisor: text, position },
  );
}
