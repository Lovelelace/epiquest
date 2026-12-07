import type { DiceExpression, DiceNode, KeepModifier, RerollModifier } from "./ast.js";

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

/**
 * Probabilité de chaque face d'un dé, de 1 à `sides` : `faces[i]` est la probabilité de `i + 1`.
 * Avec une relance (`ro`), une face trop faible n'est gardée que si la relance la redonne.
 */
function faceProbabilities(sides: number, reroll?: RerollModifier): number[] {
  const uniform = 1 / sides;
  if (!reroll) {
    return Array.from({ length: sides }, () => uniform);
  }
  // Une face ≤ seuil n'apparaît qu'après une relance (probabilité seuil / faces, puis 1 / faces) ;
  // une face au-dessus apparaît du premier coup ou après une relance.
  const rerollChance = reroll.threshold / sides;
  return Array.from({ length: sides }, (_, index) =>
    index + 1 <= reroll.threshold ? rerollChance * uniform : uniform + rerollChance * uniform,
  );
}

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
function diceSum(count: number, faces: number[]): Distribution {
  let result = constant(0);
  let power: Distribution = { offset: 1, probabilities: faces };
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

/**
 * Somme des `keep` dés les plus hauts (ou les plus bas) parmi `count` dés identiques.
 *
 * Les faces sont parcourues de la meilleure à la moins bonne (de la plus haute à la plus basse
 * pour `kh`). Pour chaque face, on choisit combien des dés restants tombent dessus ; les premiers
 * dés rencontrés sont ceux qui sont gardés. Dès que `keep` dés sont placés, la somme gardée est
 * connue : les dés restants doivent seulement tomber sur des faces moins bonnes.
 *
 * État : `states[placed][sum]`, probabilité d'avoir placé `placed` dés (moins de `keep`) dont la
 * somme vaut `sum`.
 */
function keptSum(count: number, faces: number[], keep: KeepModifier): Distribution {
  const sides = faces.length;
  const order = Array.from({ length: sides }, (_, index) => index + 1);
  if (keep.mode === "highest") {
    order.reverse();
  }

  const result = new Array<number>(keep.count * sides + 1).fill(0);
  let states: number[][] = [[1]];
  // Probabilité qu'un dé tombe sur une face pas encore parcourue (donc moins bonne).
  let remaining = 1;

  for (const face of order) {
    const chance = faces[face - 1] ?? 0;
    remaining = Math.max(0, remaining - chance);
    const next: number[][] = Array.from({ length: keep.count }, () => []);

    states.forEach((sums, placed) => {
      const free = count - placed;
      sums.forEach((probability, sum) => {
        if (!probability) return;
        // ways = C(free, onFace) × chance^onFace, calculé de proche en proche.
        let ways = 1;
        for (let onFace = 0; onFace <= free; onFace += 1) {
          if (onFace > 0) {
            ways *= ((free - onFace + 1) / onFace) * chance;
            if (ways === 0) break;
          }
          const total = placed + onFace;
          if (total < keep.count) {
            const row = (next[total] ??= []);
            const key = sum + onFace * face;
            row[key] = (row[key] ?? 0) + probability * ways;
          } else {
            const keptSumValue = sum + (keep.count - placed) * face;
            const rest = remaining ** (count - total);
            result[keptSumValue] = (result[keptSumValue] ?? 0) + probability * ways * rest;
          }
        }
      });
    });
    states = next;
  }

  // Les sommes possibles vont de keep × 1 à keep × faces.
  return {
    offset: keep.count,
    probabilities: result.slice(keep.count, keep.count * sides + 1),
  };
}

function diceGroup(node: DiceNode): Distribution {
  const faces = faceProbabilities(node.sides, node.reroll);
  return node.keep ? keptSum(node.count, faces, node.keep) : diceSum(node.count, faces);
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
 * probabilité de chaque résultat, en tenant compte des relances (`ro`) et des dés gardés (`kh`,
 * `kl`). Le calcul est exact.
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
