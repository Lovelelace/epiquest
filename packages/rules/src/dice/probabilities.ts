import type { DiceExpression, DiceNode, KeepModifier, RerollModifier } from "./ast.js";
import { DiceEvaluationError } from "./errors.js";
import { divisionByZero, evaluateDiceExpression } from "./evaluate.js";
import { createSeededRandom } from "./random.js";

/** Probability of getting a specific value. */
export interface ValueProbability {
  value: number;
  /** Between 0 and 1. */
  probability: number;
}

/** What a roll can produce, computed without rolling any dice. */
export interface DiceProbabilities {
  /** Smallest possible result (with `exact: false`: the smallest observed). */
  min: number;
  /** Largest possible result (with `exact: false`: the largest observed). */
  max: number;
  /** Mean of the successful rolls. */
  mean: number;
  /**
   * Each possible result, from smallest to largest, with its probability among the successful
   * rolls. Results whose probability is too small to be represented (less than 10^-308) are not
   * listed.
   */
  distribution: ValueProbability[];
  /** Probability that the roll fails by division by zero, for example 0.25 for `10 / (1d4 - 1)`. */
  failureProbability: number;
  /** `false` if the exact computation was too costly: the values come from a simulation. */
  exact: boolean;
}

export interface DiceProbabilitiesOptions {
  /**
   * Number of elementary operations allowed for the exact computation, before switching to a
   * simulation. Mostly used by tests.
   */
  maxOperations?: number;
}

/**
 * Default budget of the exact computation: about 200 ms at most (measured: 100d100, 37 million
 * operations, in 150 ms). Beyond that, the simulation takes over.
 */
export const DEFAULT_MAX_OPERATIONS = 50_000_000;
/** Maximum gap between the smallest and the largest result of an exact distribution. */
const MAX_RANGE = 1_000_000;
/** Total number of dice rolled by a simulation, to bound its duration. */
const SIMULATION_DICE = 1_000_000;
const MIN_SAMPLES = 10_000;
const MAX_SAMPLES = 100_000;
/** Fixed seed: the same expression always gives the same simulation. */
const SIMULATION_SEED = 20_261_207;

/**
 * Dense distribution: `probabilities[i]` is the probability of the value `offset + i`.
 * `mass` is the probability that the subexpression succeeds (no division by zero), computed
 * separately to avoid accumulating rounding errors; the probabilities sum to `mass`.
 */
interface Distribution {
  offset: number;
  probabilities: number[];
  mass: number;
}

/** Internal signal: the exact computation exceeds the budget. */
class TooCostly extends Error {}

class Budget {
  constructor(private remaining: number) {}

  /** Call BEFORE a computation, with its number of operations. */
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
 * Probability of each face of a die, from 1 to `sides`: `faces[i]` is the probability of `i + 1`.
 * With a reroll (`ro`), a face that is too low is only kept if the reroll gives it again.
 */
function faceProbabilities(sides: number, reroll?: RerollModifier): number[] {
  const uniform = 1 / sides;
  if (!reroll) {
    return Array.from({ length: sides }, () => uniform);
  }
  // A face ≤ threshold only appears after a reroll (probability threshold / sides, then 1 / sides);
  // a face above it appears on the first roll or after a reroll.
  const rerollChance = reroll.threshold / sides;
  return Array.from({ length: sides }, (_, index) =>
    index + 1 <= reroll.threshold ? rerollChance * uniform : uniform + rerollChance * uniform,
  );
}

/** Sum of two independent rolls (convolution product). */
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

/** Negation of a roll: values change sign, the order is reversed. */
function negate(a: Distribution): Distribution {
  return {
    offset: -lastValue(a),
    probabilities: [...a.probabilities].reverse(),
    mass: a.mass,
  };
}

/**
 * Product or quotient (rounded down) of two independent rolls: every pair of values is combined.
 * A zero divisor makes the roll fail: its probability is removed.
 *
 * The extreme values on each side are always combined, even if their probability has rounded to
 * 0: the minimum and maximum of the result stay exact.
 */
function combine(
  a: Distribution,
  b: Distribution,
  operator: "*" | "/",
  divisor: DiceExpression,
  budget: Budget,
): Distribution {
  if (operator === "/" && b.offset === 0 && b.probabilities.length === 1) {
    // The divisor is always 0: the roll is impossible, as with a real roll.
    throw divisionByZero(divisor);
  }
  budget.spend(a.probabilities.length * b.probabilities.length);

  const results = new Map<number, number>();
  const aLast = a.probabilities.length - 1;
  const bLast = b.probabilities.length - 1;
  // Probability of the pairs where the divisor is 0: these rolls fail.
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
      const value = raw === 0 ? 0 : raw; // never -0
      results.set(value, (results.get(value) ?? 0) + pa * pb);
    });
  });

  // A loop rather than Math.min(...values): with a million values, spreading the arguments would
  // overflow the call stack.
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

/** Sum of `count` identical dice, by successive doubling (fewer convolutions). */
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
 * Sum of the `keep` highest (or lowest) dice among `count` identical dice.
 *
 * Faces are visited from best to worst (from highest to lowest for `kh`). For each face, we choose
 * how many of the remaining dice land on it; the first dice encountered are the kept ones. As soon
 * as `keep` dice are placed, the kept sum is known: the remaining dice only need to land on worse
 * faces.
 *
 * State: `states[placed][sum]`, probability of having placed `placed` dice (fewer than `keep`)
 * whose sum is `sum`.
 */
function keptSum(count: number, faces: number[], keep: KeepModifier, budget: Budget): Distribution {
  const sides = faces.length;
  // Upper bound on the number of operations: faces × states (placed dice × sums) × remaining dice.
  budget.spend(sides * keep.count * (keep.count * sides + 1) * (count + 1));

  const order = Array.from({ length: sides }, (_, index) => index + 1);
  if (keep.mode === "highest") {
    order.reverse();
  }

  const result = new Array<number>(keep.count * sides + 1).fill(0);
  let states: number[][] = [[1]];
  // Probability that a die lands on a face not yet visited (hence worse).
  let remaining = 1;

  for (const face of order) {
    const chance = faces[face - 1] ?? 0;
    remaining = Math.max(0, remaining - chance);
    const next: number[][] = Array.from({ length: keep.count }, () => []);

    states.forEach((sums, placed) => {
      const free = count - placed;
      sums.forEach((probability, sum) => {
        if (!probability) return;
        // ways = C(free, onFace) × chance^onFace, computed incrementally.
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

  // Possible sums range from keep × 1 to keep × sides.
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
    // Only impossible results are discarded: even 10^-200 (all 1s on 100d100) is a real
    // probability. The computations only add and multiply positive numbers: they do not create
    // spurious probabilities through rounding errors.
    if (probability > 0) {
      const value = offset + index;
      distribution.push({ value, probability: probability / mass });
      weightedSum += value * probability;
    }
  });
  // The minimum and maximum come from the bounds of the distribution, not from the probabilities:
  // an extremely small probability (less than 10^-308) becomes 0 in JavaScript, although the
  // value is still possible (300 on 100d20 + 100d20 + 100d20 has a probability of about 10^-390).
  return {
    min: offset,
    max: offset + probabilities.length - 1,
    mean: weightedSum / mass,
    distribution,
    failureProbability: Math.max(0, 1 - mass),
    exact: true,
  };
}

/** Maximum number of dice rolled by a roll (a reroll can double a group). */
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

/** Approximation by simulation, with a fixed seed to always give the same result. */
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
 * Computes, without rolling any dice, what an expression can produce: minimum, maximum, mean,
 * probability of each result and probability of failure (division by zero). The computation is
 * exact as long as it stays within the budget; beyond that, the result comes from a simulation
 * (`exact: false`).
 *
 * @throws DiceEvaluationError `DIVISION_BY_ZERO` if a divisor is always 0: no roll can succeed.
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
 * Probability that a roll gives `target` or more: chance of hitting an Armor Class, of succeeding
 * on a saving throw against a DC… A roll that fails (division by zero) never reaches the value: the
 * result covers all rolls.
 *
 * With `exact: false`, the result is an estimate, like the probabilities it comes from.
 */
export function probabilityAtLeast(probabilities: DiceProbabilities, target: number): number {
  const reached = probabilities.distribution.reduce(
    (sum, { value, probability }) => (value >= target ? sum + probability : sum),
    0,
  );
  return Math.min(1, Math.max(0, reached * (1 - probabilities.failureProbability)));
}
