import { ABILITIES, type Ability, abilityModifier } from "../abilities.js";
import type { AbilityBonus, AbilityScores } from "./types.js";

/** Final scores: base scores plus every bonus (species, background, increases). */
export function finalAbilityScores(
  base: AbilityScores,
  bonuses: readonly AbilityBonus[],
): AbilityScores {
  const scores = { ...base };
  for (const bonus of bonuses) {
    scores[bonus.ability] += bonus.amount;
  }
  return scores;
}

/** Modifier of each ability. */
export function abilityModifiers(scores: AbilityScores): Record<Ability, number> {
  const modifiers = {} as Record<Ability, number>; // filled for every key just below
  for (const ability of ABILITIES) {
    modifiers[ability] = abilityModifier(scores[ability]);
  }
  return modifiers;
}
