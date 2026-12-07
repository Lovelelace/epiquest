import type { DiceExpression, DiceNode, KeepModifier, RerollModifier } from "./ast.js";
import { DiceEvaluationError } from "./errors.js";
import { divisionByZero, evaluateDiceExpression } from "./evaluate.js";
import { createSeededRandom } from "./random.js";

/** Probabilité d'obtenir une valeur précise. */
export interface ValueProbability {
  value: number;
  /** Entre 0 et 1. */
  probability: number;
}

/** Ce qu'un jet peut donner, calculé sans lancer de dés. */
export interface DiceProbabilities {
  /** Plus petit résultat possible (avec `exact: false` : le plus petit observé). */
  min: number;
  /** Plus grand résultat possible (avec `exact: false` : le plus grand observé). */
  max: number;
  /** Moyenne des jets qui réussissent. */
  mean: number;
  /**
   * Chaque résultat possible, du plus petit au plus grand, avec sa probabilité parmi les jets qui
   * réussissent. Les résultats dont la probabilité est trop petite pour être représentée (moins de
   * 10^-308) n'y figurent pas.
   */
  distribution: ValueProbability[];
  /** Probabilité que le jet échoue par division par zéro, par exemple 0,25 pour `10 / (1d4 - 1)`. */
  failureProbability: number;
  /** `false` si le calcul exact était trop coûteux : les valeurs viennent d'une simulation. */
  exact: boolean;
}

export interface DiceProbabilitiesOptions {
  /**
   * Nombre d'opérations élémentaires autorisées pour le calcul exact, avant de passer à une
   * simulation. Sert surtout aux tests.
   */
  maxOperations?: number;
}

/**
 * Budget par défaut du calcul exact : environ 200 ms au plus (mesuré : 100d100, 37 millions
 * d'opérations, en 150 ms). Au-delà, la simulation prend le relais.
 */
export const DEFAULT_MAX_OPERATIONS = 50_000_000;
/** Écart maximal entre le plus petit et le plus grand résultat d'une distribution exacte. */
const MAX_RANGE = 1_000_000;
/** Nombre de dés lancés au total par une simulation, pour en borner la durée. */
const SIMULATION_DICE = 1_000_000;
const MIN_SAMPLES = 10_000;
const MAX_SAMPLES = 100_000;
/** Graine fixe : une même expression donne toujours la même simulation. */
const SIMULATION_SEED = 20_261_207;

/**
 * Distribution dense : `probabilities[i]` est la probabilité de la valeur `offset + i`.
 * `mass` est la probabilité que la sous-expression réussisse (pas de division par zéro), calculée
 * à part pour ne pas cumuler les erreurs d'arrondi ; les probabilités ont `mass` pour somme.
 */
interface Distribution {
  offset: number;
  probabilities: number[];
  mass: number;
}

/** Signal interne : le calcul exact dépasse le budget. */
class TooCostly extends Error {}

class Budget {
  constructor(private remaining: number) {}

  /** À appeler AVANT un calcul, avec son nombre d'opérations. */
  spend(operations: number): void {
    this.remaining -= operations;
    if (this.remaining < 0) {
      throw new TooCostly();
    }
  }
}

const constant = (value: number): Distribution => ({ offset: value, probabilities: [1], mass: 1 });

const lastValue = (d: Distribution): number => d.offset + d.probabilities.length - 1;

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
function add(a: Distribution, b: Distribution, budget: Budget): Distribution {
  budget.spend(a.probabilities.length * b.probabilities.length);
  const probabilities = new Array<number>(a.probabilities.length + b.probabilities.length - 1).fill(
    0,
  );
  a.probabilities.forEach((pa, i) => {
    if (pa === 0) return;
    b.probabilities.forEach((pb, j) => {
      probabilities[i + j] = (probabilities[i + j] ?? 0) + pa * pb;
    });
  });
  return { offset: a.offset + b.offset, probabilities, mass: a.mass * b.mass };
}

/** Opposé d'un jet : les valeurs changent de signe, l'ordre s'inverse. */
function negate(a: Distribution): Distribution {
  return {
    offset: -lastValue(a),
    probabilities: [...a.probabilities].reverse(),
    mass: a.mass,
  };
}

/**
 * Produit ou quotient (arrondi à l'entier inférieur) de deux jets indépendants : chaque paire de
 * valeurs est combinée. Un diviseur nul fait échouer le jet : sa probabilité est retirée.
 *
 * Les valeurs extrêmes de chaque côté sont toujours combinées, même si leur probabilité est
 * devenue 0 par arrondi : le minimum et le maximum du résultat restent exacts.
 */
function combine(
  a: Distribution,
  b: Distribution,
  operator: "*" | "/",
  divisor: DiceExpression,
  budget: Budget,
): Distribution {
  if (operator === "/" && b.offset === 0 && b.probabilities.length === 1) {
    // Le diviseur vaut toujours 0 : le jet est impossible, comme lors d'un vrai lancer.
    throw divisionByZero(divisor);
  }
  budget.spend(a.probabilities.length * b.probabilities.length);

  const results = new Map<number, number>();
  const aLast = a.probabilities.length - 1;
  const bLast = b.probabilities.length - 1;
  // Probabilité des paires où le diviseur vaut 0 : ces jets échouent.
  let failed = 0;

  a.probabilities.forEach((pa, i) => {
    if (pa === 0 && i !== 0 && i !== aLast) return;
    const left = a.offset + i;
    b.probabilities.forEach((pb, j) => {
      if (pb === 0 && j !== 0 && j !== bLast) return;
      const right = b.offset + j;
      if (operator === "/" && right === 0) {
        failed += pa * pb;
        return;
      }
      const raw = operator === "*" ? left * right : Math.floor(left / right);
      const value = raw === 0 ? 0 : raw; // jamais -0
      results.set(value, (results.get(value) ?? 0) + pa * pb);
    });
  });

  // Une boucle plutôt que Math.min(...valeurs) : avec un million de valeurs, la décomposition des
  // arguments dépasserait la pile d'appels.
  let offset = Infinity;
  let highest = -Infinity;
  for (const value of results.keys()) {
    if (value < offset) offset = value;
    if (value > highest) highest = value;
  }
  const range = highest - offset + 1;
  if (range > MAX_RANGE) {
    throw new TooCostly();
  }
  budget.spend(range);
  const probabilities = new Array<number>(range).fill(0);
  results.forEach((probability, value) => {
    probabilities[value - offset] = probability;
  });
  const mass = a.mass * b.mass - failed;
  return { offset, probabilities, mass };
}

/** Somme de `count` dés identiques, par doublements successifs (moins de convolutions). */
function diceSum(count: number, faces: number[], budget: Budget): Distribution {
  let result = constant(0);
  let power: Distribution = { offset: 1, probabilities: faces, mass: 1 };
  for (let remaining = count; remaining > 0; remaining = Math.floor(remaining / 2)) {
    if (remaining % 2 === 1) {
      result = add(result, power, budget);
    }
    if (remaining > 1) {
      power = add(power, power, budget);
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
function keptSum(count: number, faces: number[], keep: KeepModifier, budget: Budget): Distribution {
  const sides = faces.length;
  // Majorant du nombre d'opérations : faces × états (dés placés × sommes) × dés restants.
  budget.spend(sides * keep.count * (keep.count * sides + 1) * (count + 1));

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
    mass: 1,
  };
}

function diceGroup(node: DiceNode, budget: Budget): Distribution {
  const faces = faceProbabilities(node.sides, node.reroll);
  return node.keep
    ? keptSum(node.count, faces, node.keep, budget)
    : diceSum(node.count, faces, budget);
}

function distributionOf(node: DiceExpression, budget: Budget): Distribution {
  switch (node.type) {
    case "number":
      return constant(node.value);
    case "dice":
      return diceGroup(node, budget);
    case "negate":
      return negate(distributionOf(node.operand, budget));
    case "binary": {
      const left = distributionOf(node.left, budget);
      const right = distributionOf(node.right, budget);
      switch (node.operator) {
        case "+":
          return add(left, right, budget);
        case "-":
          return add(left, negate(right), budget);
        case "*":
        case "/":
          return combine(left, right, node.operator, node.right, budget);
      }
    }
  }
}

function exactProbabilities(expression: DiceExpression, budget: Budget): DiceProbabilities {
  const { offset, probabilities, mass } = distributionOf(expression, budget);
  const distribution: ValueProbability[] = [];
  let weightedSum = 0;
  probabilities.forEach((probability, index) => {
    // Seuls les résultats impossibles sont écartés : même 10^-200 (100 fois 1 sur 100d100) est
    // une vraie probabilité. Les calculs n'additionnent et ne multiplient que des nombres
    // positifs : ils ne créent pas de fausse probabilité par erreur d'arrondi.
    if (probability > 0) {
      const value = offset + index;
      distribution.push({ value, probability: probability / mass });
      weightedSum += value * probability;
    }
  });
  // Le minimum et le maximum viennent des bornes de la distribution, pas des probabilités : une
  // probabilité extrêmement petite (moins de 10^-308) devient 0 en JavaScript, alors que la
  // valeur reste possible (300 sur 100d20 + 100d20 + 100d20 a une probabilité d'environ 10^-390).
  return {
    min: offset,
    max: offset + probabilities.length - 1,
    mean: weightedSum / mass,
    distribution,
    failureProbability: Math.max(0, 1 - mass),
    exact: true,
  };
}

/** Nombre maximal de dés lancés par un jet (une relance peut doubler un groupe). */
function diceCount(node: DiceExpression): number {
  switch (node.type) {
    case "number":
      return 0;
    case "dice":
      return node.reroll ? node.count * 2 : node.count;
    case "negate":
      return diceCount(node.operand);
    case "binary":
      return diceCount(node.left) + diceCount(node.right);
  }
}

/** Approximation par simulation, avec une graine fixe pour toujours donner le même résultat. */
function simulatedProbabilities(expression: DiceExpression): DiceProbabilities {
  const samples = Math.min(
    MAX_SAMPLES,
    Math.max(MIN_SAMPLES, Math.floor(SIMULATION_DICE / Math.max(1, diceCount(expression)))),
  );
  const rollDie = createSeededRandom(SIMULATION_SEED);
  const counts = new Map<number, number>();
  let failures = 0;
  let lastFailure: DiceEvaluationError | undefined;

  for (let i = 0; i < samples; i += 1) {
    try {
      const { total } = evaluateDiceExpression(expression, rollDie);
      counts.set(total, (counts.get(total) ?? 0) + 1);
    } catch (error) {
      if (!(error instanceof DiceEvaluationError)) throw error;
      failures += 1;
      lastFailure = error;
    }
  }

  const successes = samples - failures;
  if (successes === 0 && lastFailure) {
    throw lastFailure;
  }
  const distribution = [...counts.entries()]
    .map(([value, count]) => ({ value, probability: count / successes }))
    .sort((a, b) => a.value - b.value);
  const mean = distribution.reduce((sum, { value, probability }) => sum + value * probability, 0);
  return {
    min: distribution[0]?.value ?? 0,
    max: distribution[distribution.length - 1]?.value ?? 0,
    mean,
    distribution,
    failureProbability: failures / samples,
    exact: false,
  };
}

/**
 * Calcule, sans lancer de dés, ce qu'une expression peut donner : minimum, maximum, moyenne,
 * probabilité de chaque résultat et probabilité d'échec (division par zéro). Le calcul est exact
 * tant qu'il reste dans le budget ; au-delà, le résultat vient d'une simulation (`exact: false`).
 *
 * @throws DiceEvaluationError `DIVISION_BY_ZERO` si un diviseur vaut toujours 0 : aucun jet ne
 * peut réussir.
 */
export function diceProbabilities(
  expression: DiceExpression,
  options: DiceProbabilitiesOptions = {},
): DiceProbabilities {
  const budget = new Budget(options.maxOperations ?? DEFAULT_MAX_OPERATIONS);
  try {
    return exactProbabilities(expression, budget);
  } catch (error) {
    if (error instanceof TooCostly) {
      return simulatedProbabilities(expression);
    }
    throw error;
  }
}

/**
 * Probabilité qu'un jet donne `target` ou plus : chance de toucher une classe d'armure, de réussir
 * un jet de sauvegarde contre un DD… Un jet qui échoue (division par zéro) n'atteint jamais la
 * valeur : le résultat porte sur l'ensemble des jets.
 *
 * Avec `exact: false`, le résultat est une estimation, comme les probabilités d'où il vient.
 */
export function probabilityAtLeast(probabilities: DiceProbabilities, target: number): number {
  const reached = probabilities.distribution.reduce(
    (sum, { value, probability }) => (value >= target ? sum + probability : sum),
    0,
  );
  return Math.min(1, Math.max(0, reached * (1 - probabilities.failureProbability)));
}
