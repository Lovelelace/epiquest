import { evaluateDiceExpression } from "../dice/evaluate.js";
import { parseDiceExpression } from "../dice/parser.js";
import type { RollDie } from "../dice/random.js";

export const ABILITY_ROLL_DICE = 4;
export const ABILITY_ROLL_KEPT = 3;
export const ABILITY_ROLL_SIDES = 6;
export const ABILITY_SCORE_COUNT = 6;

export interface AbilityScoreRoll {
  dice: number[];
  total: number;
}

/** The SRD method in dice engine notation: 4d6, keep the 3 highest. */
const ABILITY_ROLL = parseDiceExpression(
  `${ABILITY_ROLL_DICE}d${ABILITY_ROLL_SIDES}kh${ABILITY_ROLL_KEPT}`,
);

/**
 * A 4d6 roll keeping the 3 highest dice, rolled by the dice engine. `dice` gives the 4 dice in
 * roll order.
 *
 * @throws RangeError if `rollDie` returns an impossible value.
 */
export function rollAbilityScore(rollDie: RollDie): AbilityScoreRoll {
  const { total, groups } = evaluateDiceExpression(ABILITY_ROLL, rollDie);
  return { dice: groups[0]?.rolls ?? [], total };
}

/** The six rolls of the "4d6, keep the 3 highest" method. */
export function rollAbilityScores(rollDie: RollDie): AbilityScoreRoll[] {
  return Array.from({ length: ABILITY_SCORE_COUNT }, () => rollAbilityScore(rollDie));
}
