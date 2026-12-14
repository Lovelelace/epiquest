import type { Ability } from "../abilities.js";
import type { Skill } from "./skills.js";

/** Score of each of the six abilities. */
export type AbilityScores = Record<Ability, number>;

/** Origin of an ability bonus, to display and validate it. */
export type AbilityBonusSource = "species" | "background" | "ability-score-improvement";

export interface AbilityBonus {
  ability: Ability;
  amount: number;
  source: AbilityBonusSource;
}

/** SRD data of an armor, reduced to what the engine uses. */
export interface ArmorData {
  category: "light" | "medium" | "heavy";
  baseArmorClass: number;
  /** Cap on the Dexterity modifier added to AC, `null` if uncapped. */
  dexterityCap: number | null;
  /** Minimum Strength to wear the armor without losing speed, `null` if none. */
  strengthRequirement: number | null;
  hasStealthDisadvantage: boolean;
}

/** Unarmored Defense of a class (barbarian: Constitution, monk: Wisdom). */
export interface UnarmoredDefense {
  ability: Ability;
  allowsShield: boolean;
}

export type SpellcastingProgression = "full" | "half" | "pact";

export interface ClassData {
  index: string;
  hitDie: number;
  savingThrows: readonly Ability[];
  spellcasting: { ability: Ability; progression: SpellcastingProgression } | null;
  unarmoredDefense: UnarmoredDefense | null;
}

export interface SpeciesData {
  index: string;
  speed: number;
  /** Extra HP per level (Dwarven Toughness). */
  hitPointBonusPerLevel: number;
}

/** AC bonus outside armor and shield (Defense fighting style, magic item…). */
export interface ArmorClassBonus {
  source: string;
  amount: number;
  requiresArmor: boolean;
}

/** Character whose choices are resolved against the SRD data: engine input. */
export interface CharacterBuild {
  level: number;
  classData: ClassData;
  species: SpeciesData;
  baseAbilityScores: AbilityScores;
  abilityBonuses: readonly AbilityBonus[];
  skillProficiencies: readonly Skill[];
  skillExpertise: readonly Skill[];
  /** Hit die result (roll or average) for each level after the first. */
  hitPointGains: readonly number[];
  armor: ArmorData | null;
  hasShield: boolean;
  armorClassBonuses: readonly ArmorClassBonus[];
  /** Total carried weight, in pounds. */
  carriedWeight: number;
}
