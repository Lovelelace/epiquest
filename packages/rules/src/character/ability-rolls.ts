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

/** La méthode du SRD en notation du moteur de dés : 4d6, garder les 3 meilleurs. */
const ABILITY_ROLL = parseDiceExpression(
  `${ABILITY_ROLL_DICE}d${ABILITY_ROLL_SIDES}kh${ABILITY_ROLL_KEPT}`,
);

/**
 * Un tirage 4d6 dont on garde les 3 meilleurs dés, lancé par le moteur de dés. `dice` donne les
 * 4 dés dans l'ordre du tirage.
 *
 * @throws RangeError si `rollDie` renvoie une valeur impossible.
 */
export function rollAbilityScore(rollDie: RollDie): AbilityScoreRoll {
  const { total, groups } = evaluateDiceExpression(ABILITY_ROLL, rollDie);
  return { dice: groups[0]?.rolls ?? [], total };
}

/** Les six tirages de la méthode « 4d6, garder les 3 meilleurs ». */
export function rollAbilityScores(rollDie: RollDie): AbilityScoreRoll[] {
  return Array.from({ length: ABILITY_SCORE_COUNT }, () => rollAbilityScore(rollDie));
}
