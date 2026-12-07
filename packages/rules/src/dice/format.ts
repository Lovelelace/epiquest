import type { BinaryOperator, DiceExpression, DiceNode } from "./ast.js";

/** Écriture d'un groupe de dés : `2d6` par défaut, `2d6 [3, 5]` dans le détail d'un jet. */
export type DiceRenderer = (node: DiceNode) => string;

/** Notation canonique d'un groupe de dés : `2d6`, `4d6kh3`, `2d6ro2`, `2d20ro1kh1`. */
export function diceNotation(node: DiceNode): string {
  const reroll = node.reroll ? `ro${node.reroll.threshold}` : "";
  const keep = node.keep ? `${node.keep.mode === "highest" ? "kh" : "kl"}${node.keep.count}` : "";
  return `${node.count}d${node.sides}${reroll}${keep}`;
}

const plainDice: DiceRenderer = diceNotation;

/** Priorité d'un nœud : plus elle est haute, plus il se lie fortement à ses voisins. */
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
 * Écrit une expression sous sa forme canonique : `d20` devient `1d20`, `2D6+3` devient
 * `2d6 + 3`, et seules les parenthèses nécessaires sont gardées. C'est la forme enregistrée
 * dans l'historique et affichée aux joueurs. Relire le texte produit redonne le même arbre.
 */
export function formatDiceExpression(node: DiceExpression): string {
  return formatWith(node, plainDice);
}

/**
 * Même mise en forme que `formatDiceExpression`, avec une écriture personnalisée des groupes de
 * dés. Les groupes sont parcourus dans l'ordre du texte, comme lors de l'évaluation.
 */
export function formatWith(node: DiceExpression, renderDice: DiceRenderer): string {
  return format(node, true, renderDice);
}

/**
 * @param leading vrai si le nœud est en tête d'expression ou juste après « ( » : seul endroit
 * où le parseur accepte un moins unaire sans parenthèses.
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
      // À gauche, une priorité égale se passe de parenthèses (lecture de gauche à droite) ;
      // à droite, elle en exige : 10 - (2 - 3) n'est pas 10 - 2 - 3.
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
