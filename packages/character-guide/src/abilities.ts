import {
  ABILITIES,
  type Ability,
  abilityModifier,
  POINT_BUY_BUDGET,
  pointBuyCost,
  STANDARD_ARRAY,
} from "@epiquest/rules";
import type {
  AbilityMethod,
  AbilityScores,
  CharacterDraft,
  CreationOptions,
} from "@epiquest/schemas";

export { ABILITY_LABELS as ABILITY_NAMES } from "@epiquest/rules";

export const METHOD_NAMES: Record<AbilityMethod, string> = {
  "point-buy": "Point buy",
  "standard-array": "Standard array",
  rolled: "4d6 (keep the highest 3)",
};

export const POINT_BUY_MIN = 8;
export const POINT_BUY_MAX = 15;

/** Scores being entered: a value may be missing until the assignment is finished. */
export type PartialScores = Record<Ability, number | null>;

export const EMPTY_SCORES: PartialScores = {
  str: null,
  dex: null,
  con: null,
  int: null,
  wis: null,
  cha: null,
};
export const POINT_BUY_START: PartialScores = { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 };

export function isComplete(scores: PartialScores): scores is AbilityScores {
  return ABILITIES.every((ability) => scores[ability] !== null);
}

/** Values offered by the method (standard array or rolled values), in order. */
export function availableValues(method: AbilityMethod, draft: CharacterDraft): number[] {
  if (method === "standard-array") return [...STANDARD_ARRAY];
  return (draft.abilityRolls ?? []).map((roll) => roll.total);
}

/** Removes one occurrence of each already assigned value from the list. */
export function remainingValues(values: number[], scores: PartialScores): number[] {
  const remaining = [...values];
  for (const ability of ABILITIES) {
    const score = scores[ability];
    const index = score === null ? -1 : remaining.indexOf(score);
    if (index >= 0) remaining.splice(index, 1);
  }
  return remaining;
}

/** Points left in the point buy, or `null` if a value falls outside the table. */
export function pointsLeft(scores: PartialScores): number | null {
  if (!isComplete(scores)) return null;
  const cost = pointBuyCost(scores);
  return cost === null ? null : POINT_BUY_BUDGET - cost;
}

/** Is the assignment valid for its method? */
export function isValidAssignment(
  method: AbilityMethod,
  draft: CharacterDraft,
  scores: PartialScores,
): boolean {
  if (!isComplete(scores)) return false;
  if (method === "point-buy") {
    const left = pointsLeft(scores);
    return left !== null && left >= 0;
  }
  return remainingValues(availableValues(method, draft), scores).length === 0;
}

export function originBonus(options: CreationOptions | null, ability: Ability): number {
  return (options?.originBonuses ?? [])
    .filter((bonus) => bonus.ability === ability)
    .reduce((total, bonus) => total + bonus.amount, 0);
}

export function formatModifier(score: number): string {
  const modifier = abilityModifier(score);
  return modifier >= 0 ? `+${modifier}` : `−${Math.abs(modifier)}`;
}
