import type { DiceExpression, DiceNode } from "./ast.js";
import { diceNotation } from "./format.js";

/** Probabilité d'obtenir une valeur précise. */
export interface ValueProbability {
  value: number;
  /** Entre 0 et 1. */
  probability: number;
}

/** Ce qu'un jet peut donner, calculé sans lancer de dés. */
export interface DiceProbabilities {
  /** Plus petit résultat possible. */
  min: number;
  /** Plus grand résultat possible. */
  max: number;
  mean: number;
  /**
   * Chaque résultat possible, du plus petit au plus grand, avec sa probabilité. Les résultats dont
   * la probabilité est trop petite pour être représentée (moins de 10^-308) n'y figurent pas.
   */
  distribution: ValueProbability[];
}

/**
 * Distribution dense : `probabilities[i]` est la probabilité de la valeur `offset + i`.
 * Toutes les opérations travaillent sur cette forme, plus rapide qu'une table de hachage.
 */
interface Distribution {
  offset: number;
  probabilities: number[];
}

const constant = (value: number): Distribution => ({ offset: value, probabilities: [1] });

/** Distribution d'un dé à `sides` faces : chaque face a la même probabilité. */
const singleDie = (sides: number): Distribution => ({
  offset: 1,
  probabilities: Array.from({ length: sides }, () => 1 / sides),
});

/** Somme de deux jets indépendants (produit de convolution). */
function add(a: Distribution, b: Distribution): Distribution {
  const probabilities = new Array<number>(a.probabilities.length + b.probabilities.length - 1).fill(
    0,
  );
  a.probabilities.forEach((pa, i) => {
    if (pa === 0) return;
    b.probabilities.forEach((pb, j) => {
      probabilities[i + j] = (probabilities[i + j] ?? 0) + pa * pb;
    });
  });
  return { offset: a.offset + b.offset, probabilities };
}

/** Opposé d'un jet : les valeurs changent de signe, l'ordre s'inverse. */
function negate(a: Distribution): Distribution {
  return {
    offset: -(a.offset + a.probabilities.length - 1),
    probabilities: [...a.probabilities].reverse(),
  };
}

/** Somme de `count` dés identiques, par doublements successifs (moins de convolutions). */
function diceSum(count: number, sides: number): Distribution {
  let result = constant(0);
  let power = singleDie(sides);
  for (let remaining = count; remaining > 0; remaining = Math.floor(remaining / 2)) {
    if (remaining % 2 === 1) {
      result = add(result, power);
    }
    if (remaining > 1) {
      power = add(power, power);
    }
  }
  return result;
}

function diceGroup(node: DiceNode): Distribution {
  if (node.reroll || node.keep) {
    // TODO(#74): probabilités des modificateurs ro, kh et kl (sous-issue 4.2).
    throw new Error(`Probabilités pas encore calculées pour « ${diceNotation(node)} ».`);
  }
  return diceSum(node.count, node.sides);
}

function distributionOf(node: DiceExpression): Distribution {
  switch (node.type) {
    case "number":
      return constant(node.value);
    case "dice":
      return diceGroup(node);
    case "negate":
      return negate(distributionOf(node.operand));
    case "binary":
      switch (node.operator) {
        case "+":
          return add(distributionOf(node.left), distributionOf(node.right));
        case "-":
          return add(distributionOf(node.left), negate(distributionOf(node.right)));
        default:
          // TODO(#74): multiplication et division (sous-issue 4.3).
          throw new Error(
            `Probabilités pas encore calculées pour l'opérateur « ${node.operator} ».`,
          );
      }
  }
}

/**
 * Calcule, sans lancer de dés, ce qu'une expression peut donner : minimum, maximum, moyenne et
 * probabilité de chaque résultat. Le calcul est exact.
 */
export function diceProbabilities(expression: DiceExpression): DiceProbabilities {
  const { offset, probabilities } = distributionOf(expression);
  const distribution: ValueProbability[] = [];
  probabilities.forEach((probability, index) => {
    // Seuls les résultats impossibles sont écartés : même 10^-200 (100 fois 1 sur 100d100) est
    // une vraie probabilité. Les calculs n'additionnent et ne multiplient que des nombres positifs :
    // ils ne créent pas de fausse probabilité par erreur d'arrondi.
    if (probability > 0) {
      distribution.push({ value: offset + index, probability });
    }
  });
  const mean = distribution.reduce((sum, { value, probability }) => sum + value * probability, 0);
  // Le minimum et le maximum viennent des bornes de la distribution, pas des probabilités : une
  // probabilité extrêmement petite (moins de 10^-308) devient 0 en JavaScript, alors que la
  // valeur reste possible (300 sur 100d20 + 100d20 + 100d20 a une probabilité d'environ 10^-390).
  return {
    min: offset,
    max: offset + probabilities.length - 1,
    mean,
    distribution,
  };
}
