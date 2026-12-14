import type { RollDie } from "../dice/random.js";
import {
  cantripsKnown,
  type ClassProgression,
  expertiseCount,
  MAX_SUPPORTED_LEVEL,
} from "./class-progression.js";
import { averageHitDieGain } from "./hit-points.js";

export type HitPointMethod = "average" | "roll";

/** HP gain of a new level: the hit die average, or a roll made by the server. */
export function hitPointGain(method: HitPointMethod, hitDie: number, rollDie: RollDie): number {
  return method === "average" ? averageHitDieGain(hitDie) : rollDie(hitDie);
}

/** What reaching the next level brings, to guide the player. */
export interface LevelUpGains {
  nextLevel: number;
  /** The subclass is chosen at this level. */
  choosesSubclass: boolean;
  abilityScoreImprovement: boolean;
  expertiseCount: number;
  newCantrips: number;
}

/** Gains of the next level; throws beyond the highest supported level. */
export function levelUpGains(progression: ClassProgression, currentLevel: number): LevelUpGains {
  const nextLevel = currentLevel + 1;
  if (nextLevel > MAX_SUPPORTED_LEVEL) {
    throw new RangeError(`Maximum level reached: ${MAX_SUPPORTED_LEVEL}`);
  }
  const spellcasting = progression.spellcasting;
  return {
    nextLevel,
    choosesSubclass: progression.subclassLevel === nextLevel,
    abilityScoreImprovement: progression.abilityScoreImprovementLevels.includes(nextLevel),
    expertiseCount:
      expertiseCount(progression, nextLevel) - expertiseCount(progression, currentLevel),
    newCantrips: spellcasting
      ? cantripsKnown(spellcasting, nextLevel) - cantripsKnown(spellcasting, currentLevel)
      : 0,
  };
}

/** Spent slots after leveling up: the new slots are available. */
export function extendUsedSlots(used: readonly number[], slotCount: number): number[] {
  return Array.from({ length: slotCount }, (_, index) => used[index] ?? 0);
}
