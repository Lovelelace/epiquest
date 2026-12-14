/** The six abilities of the 5th edition (SRD 5.1). */
export const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"] as const;
export type Ability = (typeof ABILITIES)[number];

/** English ability names, for display labels. */
export const ABILITY_LABELS: Record<Ability, string> = {
  str: "Strength",
  dex: "Dexterity",
  con: "Constitution",
  int: "Intelligence",
  wis: "Wisdom",
  cha: "Charisma",
};

/**
 * Modifier of an ability score: floor((score - 10) / 2).
 * Example: 8 → -1, 10 → 0, 15 → +2, 20 → +5.
 */
export function abilityModifier(score: number): number {
  if (!Number.isInteger(score) || score < 1 || score > 30) {
    throw new RangeError(`Invalid ability score: ${score} (expected: integer from 1 to 30)`);
  }
  return Math.floor((score - 10) / 2);
}

/**
 * Proficiency bonus by character level: +2 at levels 1 to 4,
 * then +1 every 4 levels up to +6 at level 17.
 */
export function proficiencyBonus(level: number): number {
  if (!Number.isInteger(level) || level < 1 || level > 20) {
    throw new RangeError(`Invalid level: ${level} (expected: integer from 1 to 20)`);
  }
  return 2 + Math.floor((level - 1) / 4);
}
