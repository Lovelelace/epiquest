import type { DiceExpression } from "./ast.js";
import { DiceEvaluationError } from "./errors.js";
import { evaluateDiceExpression } from "./evaluate.js";

/** Internal signal: the evaluation asks for one more die than the prepared sequence. */
class NeedAnotherDie {
  constructor(readonly sides: number) {}
}

export interface ExhaustiveResult {
  /** Probability of each total, sorted by value. */
  distribution: { value: number; probability: number }[];
  /** Probability that the roll fails (division by zero). */
  failureProbability: number;
}

/**
 * Test reference: enumerates ALL possible dice sequences and has the evaluator compute each one.
 * Works with every rule (rerolls, kept dice, division), but only on small expressions: the number
 * of sequences grows very fast.
 */
export function exhaustiveDistribution(expression: DiceExpression): ExhaustiveResult {
  const totals = new Map<number, number>();
  let failureProbability = 0;
  const pending: { values: number[]; probability: number }[] = [{ values: [], probability: 1 }];

  for (let next = pending.pop(); next; next = pending.pop()) {
    const { values, probability } = next;
    let index = 0;
    try {
      const { total } = evaluateDiceExpression(expression, (sides) => {
        const value = values[index];
        index += 1;
        if (value === undefined) {
          throw new NeedAnotherDie(sides);
        }
        return value;
      });
      totals.set(total, (totals.get(total) ?? 0) + probability);
    } catch (signal) {
      if (signal instanceof NeedAnotherDie) {
        for (let face = 1; face <= signal.sides; face += 1) {
          pending.push({ values: [...values, face], probability: probability / signal.sides });
        }
      } else if (signal instanceof DiceEvaluationError) {
        failureProbability += probability;
      } else {
        throw signal;
      }
    }
  }

  const distribution = [...totals.entries()]
    .map(([value, probability]) => ({ value, probability }))
    .sort((a, b) => a.value - b.value);
  return { distribution, failureProbability };
}
