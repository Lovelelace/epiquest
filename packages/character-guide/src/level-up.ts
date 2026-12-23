import { type Ability, abilityModifier, classProgression } from "@epiquest/rules";
import type { Character, LevelUpOptions, LevelUpRequest } from "@epiquest/schemas";

export type ImprovementMode = "single" | "pair";
type Improvements = LevelUpRequest["abilityScoreImprovement"];

/** Ability Score Improvement choice: +2 to one, or +1 to two different ones. */
export function improvementBonuses(
  mode: ImprovementMode,
  first: Ability,
  second: Ability,
): Improvements {
  return mode === "single"
    ? [{ ability: first, amount: 2 }]
    : [
        { ability: first, amount: 1 },
        { ability: second, amount: 1 },
      ];
}

/**
 * How many spells to choose for the next level. Prepared spells: a higher modifier grants extra
 * spells at once; the server checks it again.
 */
export function maxSpellsAfterLevelUp(
  character: Character,
  options: LevelUpOptions,
  improvements: Improvements,
): number {
  const { spellcasting, abilityScores } = character.statistics;
  const isPrepared =
    classProgression(character.class.slug).spellcasting?.spells.kind === "prepared";
  if (!spellcasting || !isPrepared) return options.maxSpells;
  return improvements
    .filter((bonus) => bonus.ability === spellcasting.ability)
    .reduce((total, bonus) => {
      const score = abilityScores[bonus.ability];
      return total + abilityModifier(score + bonus.amount) - abilityModifier(score);
    }, options.maxSpells);
}

/** The rules not met, from the `details` of a refused level-up: "Choose a subclass." */
export function refusalDetails(details: unknown): string {
  if (!Array.isArray(details)) return "";
  return details
    .map((detail) => (detail as { message?: string } | null)?.message)
    .filter(Boolean)
    .join(" ");
}
