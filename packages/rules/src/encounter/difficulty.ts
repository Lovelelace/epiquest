/**
 * Combat encounter difficulty, from the XP budget per character of the System Reference Document
 * 5.2 ("Combat Encounters"), licensed under CC-BY-4.0 by Wizards of the Coast.
 */

export const ENCOUNTER_DIFFICULTIES = ["low", "moderate", "high"] as const;
export type EncounterDifficulty = (typeof ENCOUNTER_DIFFICULTIES)[number];

/** XP budget of one character, per level (index 0 is level 1). */
const XP_BUDGET_PER_CHARACTER: readonly Record<EncounterDifficulty, number>[] = [
  { low: 50, moderate: 75, high: 100 },
  { low: 100, moderate: 150, high: 200 },
  { low: 150, moderate: 225, high: 400 },
  { low: 250, moderate: 375, high: 500 },
  { low: 500, moderate: 750, high: 1100 },
  { low: 600, moderate: 1000, high: 1400 },
  { low: 750, moderate: 1300, high: 1700 },
  { low: 1000, moderate: 1700, high: 2100 },
  { low: 1300, moderate: 2000, high: 2600 },
  { low: 1600, moderate: 2300, high: 3100 },
  { low: 1900, moderate: 2900, high: 4100 },
  { low: 2200, moderate: 3700, high: 4700 },
  { low: 2600, moderate: 4200, high: 5400 },
  { low: 2900, moderate: 4900, high: 6200 },
  { low: 3300, moderate: 5400, high: 7800 },
  { low: 3800, moderate: 6100, high: 9800 },
  { low: 4500, moderate: 7200, high: 11700 },
  { low: 5000, moderate: 8700, high: 14200 },
  { low: 5500, moderate: 10700, high: 17200 },
  { low: 6400, moderate: 13200, high: 22000 },
];

export const MIN_PARTY_LEVEL = 1;
export const MAX_PARTY_LEVEL = 20;

export interface Party {
  /** Number of characters. */
  size: number;
  /** Their level (the average level of the party). */
  level: number;
}

/** The party's XP budget for each difficulty: the per-character budget times the party size. */
export function partyBudget(party: Party): Record<EncounterDifficulty, number> {
  const level = Math.min(MAX_PARTY_LEVEL, Math.max(MIN_PARTY_LEVEL, Math.round(party.level)));
  const perCharacter = XP_BUDGET_PER_CHARACTER[level - 1]!;
  const size = Math.max(0, Math.round(party.size));
  return {
    low: perCharacter.low * size,
    moderate: perCharacter.moderate * size,
    high: perCharacter.high * size,
  };
}

/**
 * Difficulty of an encounter worth `xp` for the party: the smallest budget its XP fits in, or
 * `above-high` when it goes past the high budget (risk of character deaths).
 */
export function encounterDifficulty(xp: number, party: Party): EncounterDifficulty | "above-high" {
  const budget = partyBudget(party);
  return ENCOUNTER_DIFFICULTIES.find((difficulty) => xp <= budget[difficulty]) ?? "above-high";
}
