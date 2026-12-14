/** Average gain of a hit die, rounded up: (d / 2) + 1. */
export function averageHitDieGain(hitDie: number): number {
  return hitDie / 2 + 1;
}

export interface HitPointInput {
  level: number;
  hitDie: number;
  constitutionModifier: number;
  /** Hit die result for each level after the first. */
  gains: readonly number[];
  bonusPerLevel: number;
}

/**
 * Maximum HP: maximum hit die at level 1, then the gain of each level,
 * plus the Constitution modifier and the species bonus at each level.
 */
export function hitPointMaximum(input: HitPointInput): number {
  const { level, hitDie, constitutionModifier, gains, bonusPerLevel } = input;
  if (gains.length !== level - 1) {
    throw new RangeError(
      `Invalid HP gains: ${gains.length} values for level ${level} (expected: ${level - 1})`,
    );
  }
  for (const gain of gains) {
    if (!Number.isInteger(gain) || gain < 1 || gain > hitDie) {
      throw new RangeError(`Invalid HP gain: ${gain} (expected: integer from 1 to ${hitDie})`);
    }
  }
  const dice = hitDie + gains.reduce((total, gain) => total + gain, 0);
  return dice + level * (constitutionModifier + bonusPerLevel);
}
