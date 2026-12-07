import type { DiceExpression } from "./ast.js";
import { DiceEvaluationError } from "./errors.js";
import { evaluateDiceExpression } from "./evaluate.js";

/** Signal interne : l'évaluation demande un dé de plus que la suite préparée. */
class NeedAnotherDie {
  constructor(readonly sides: number) {}
}

export interface ExhaustiveResult {
  /** Probabilité de chaque total, triée par valeur. */
  distribution: { value: number; probability: number }[];
  /** Probabilité que le jet échoue (division par zéro). */
  failureProbability: number;
}

/**
 * Référence pour les tests : énumère TOUTES les suites de dés possibles et fait calculer chacune
 * par l'évaluateur. Fonctionne avec toutes les règles (relances, dés gardés, division), mais
 * seulement sur de petites expressions : le nombre de suites croît très vite.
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
