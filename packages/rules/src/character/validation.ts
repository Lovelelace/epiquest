import { ABILITIES } from "../abilities.js";
import { finalAbilityScores } from "./ability-scores.js";
import type { Skill } from "./skills.js";
import { highestSpellLevel, spellSlots } from "./spell-slots.js";
import type { AbilityBonus, AbilityScores, SpellcastingProgression } from "./types.js";

export const MIN_LEVEL = 1;
export const MAX_LEVEL = 20;
export const MAX_ABILITY_SCORE = 20;
export const MIN_ROLLED_SCORE = 3;
export const MAX_ROLLED_SCORE = 18;
export const POINT_BUY_BUDGET = 27;
/** Cost of each score with point buy (8 to 15). */
export const POINT_BUY_COSTS: Readonly<Record<number, number>> = {
  8: 0,
  9: 1,
  10: 2,
  11: 3,
  12: 4,
  13: 5,
  14: 7,
  15: 9,
};
export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8] as const;
/** Points gained with each Ability Score Improvement. */
export const ABILITY_SCORE_IMPROVEMENT_POINTS = 2;

export type AbilityMethod = "point-buy" | "standard-array" | "rolled";

/** Choices made by the player, as sent. */
export interface CharacterChoices {
  level: number;
  abilityMethod: AbilityMethod;
  baseAbilityScores: AbilityScores;
  abilityBonuses: readonly AbilityBonus[];
  chosenSkills: readonly Skill[];
  /** Proficient skills whose proficiency bonus is doubled. */
  expertise: readonly Skill[];
  subclass: string | null;
  cantrips: readonly string[];
  spells: readonly string[];
}

export interface SpellOption {
  index: string;
  level: number;
}

/** What the class, species and background allow, resolved by the server from the SRD. */
export interface CreationRules {
  skillChoice: { count: number; options: readonly Skill[] };
  /** Skills already granted by the species and background. */
  grantedSkills: readonly Skill[];
  /** Number of expertise skills to choose. */
  expertiseCount: number;
  subclass: { level: number; options: readonly string[] };
  abilityScoreImprovementLevels: readonly number[];
  /** Expected species and background bonuses, exactly. */
  originBonuses: readonly AbilityBonus[];
  spellcasting: {
    progression: SpellcastingProgression;
    cantripsKnown: number;
    maxSpells: number;
    spellList: readonly SpellOption[];
  } | null;
  /** Scores rolled by the server (4d6, keep the 3 highest), for the "rolled" method. */
  rolledScores: readonly number[] | null;
}

export type ValidationErrorCode =
  | "LEVEL_OUT_OF_RANGE"
  | "ABILITY_OUT_OF_RANGE"
  | "POINT_BUY_OVER_BUDGET"
  | "STANDARD_ARRAY_MISMATCH"
  | "ROLLED_SCORES_MISMATCH"
  | "ORIGIN_BONUSES_MISMATCH"
  | "ABILITY_IMPROVEMENT_MISMATCH"
  | "ABILITY_ABOVE_MAXIMUM"
  | "SKILL_COUNT"
  | "SKILL_NOT_ALLOWED"
  | "SKILL_DUPLICATE"
  | "EXPERTISE_COUNT"
  | "EXPERTISE_NOT_PROFICIENT"
  | "SUBCLASS_REQUIRED"
  | "SUBCLASS_TOO_EARLY"
  | "SUBCLASS_NOT_ALLOWED"
  | "NOT_A_SPELLCASTER"
  | "CANTRIP_COUNT"
  | "SPELL_COUNT"
  | "SPELL_NOT_ALLOWED"
  | "SPELL_LEVEL_TOO_HIGH"
  | "SPELL_DUPLICATE";

export interface ValidationError {
  code: ValidationErrorCode;
  /** English message, understandable by a player. */
  message: string;
  /** Affected field in the choices, for example `chosenSkills.2`. */
  path: string;
}

type Errors = ValidationError[];

function sameMultiset(left: readonly number[], right: readonly number[]): boolean {
  const sort = (values: readonly number[]): number[] => [...values].sort((a, b) => a - b);
  return JSON.stringify(sort(left)) === JSON.stringify(sort(right));
}

function bonusKey(bonus: AbilityBonus): string {
  return `${bonus.source}:${bonus.ability}:${bonus.amount}`;
}

function validateBaseScores(choices: CharacterChoices, rules: CreationRules, errors: Errors): void {
  const scores = ABILITIES.map((ability) => choices.baseAbilityScores[ability]);
  const bounds =
    choices.abilityMethod === "point-buy" ? [8, 15] : [MIN_ROLLED_SCORE, MAX_ROLLED_SCORE];
  for (const ability of ABILITIES) {
    const score = choices.baseAbilityScores[ability];
    if (!Number.isInteger(score) || score < (bounds[0] ?? 0) || score > (bounds[1] ?? 0)) {
      errors.push({
        code: "ABILITY_OUT_OF_RANGE",
        message: `The base score ${score} must be an integer between ${bounds[0]} and ${bounds[1]}.`,
        path: `baseAbilityScores.${ability}`,
      });
    }
  }
  if (errors.length > 0) return;
  if (choices.abilityMethod === "point-buy") {
    const cost = pointBuyCost(choices.baseAbilityScores) ?? 0;
    if (cost > POINT_BUY_BUDGET) {
      errors.push({
        code: "POINT_BUY_OVER_BUDGET",
        message: `The point buy costs ${cost} points, for a budget of ${POINT_BUY_BUDGET}.`,
        path: "baseAbilityScores",
      });
    }
  } else if (choices.abilityMethod === "standard-array") {
    if (!sameMultiset(scores, STANDARD_ARRAY)) {
      errors.push({
        code: "STANDARD_ARRAY_MISMATCH",
        message: `The standard array assigns exactly the scores ${STANDARD_ARRAY.join(", ")}.`,
        path: "baseAbilityScores",
      });
    }
  } else if (!rules.rolledScores || !sameMultiset(scores, rules.rolledScores)) {
    errors.push({
      code: "ROLLED_SCORES_MISMATCH",
      message: "The scores must be the ones rolled by the server, assigned as you choose.",
      path: "baseAbilityScores",
    });
  }
}

function validateBonuses(choices: CharacterChoices, rules: CreationRules, errors: Errors): void {
  const origin = choices.abilityBonuses.filter(
    (bonus) => bonus.source !== "ability-score-improvement",
  );
  const expected = rules.originBonuses.map(bonusKey).sort();
  if (JSON.stringify(origin.map(bonusKey).sort()) !== JSON.stringify(expected)) {
    errors.push({
      code: "ORIGIN_BONUSES_MISMATCH",
      message: "The ability bonuses do not match the chosen species and background.",
      path: "abilityBonuses",
    });
  }
  const improvements = choices.abilityBonuses.filter(
    (bonus) => bonus.source === "ability-score-improvement",
  );
  const earned =
    rules.abilityScoreImprovementLevels.filter((level) => level <= choices.level).length *
    ABILITY_SCORE_IMPROVEMENT_POINTS;
  const spent = improvements.reduce((total, bonus) => total + bonus.amount, 0);
  const isWellFormed = improvements.every((bonus) => bonus.amount === 1 || bonus.amount === 2);
  if (spent !== earned || !isWellFormed) {
    errors.push({
      code: "ABILITY_IMPROVEMENT_MISMATCH",
      message: `Ability Score Improvements must assign ${earned} points (+1 or +2 at a time).`,
      path: "abilityBonuses",
    });
  }
  const final = finalAbilityScores(choices.baseAbilityScores, choices.abilityBonuses);
  for (const ability of ABILITIES) {
    if (final[ability] > MAX_ABILITY_SCORE) {
      errors.push({
        code: "ABILITY_ABOVE_MAXIMUM",
        message: `An ability score cannot exceed ${MAX_ABILITY_SCORE} (score obtained: ${final[ability]}).`,
        path: `abilityBonuses.${ability}`,
      });
    }
  }
}

function validateSkills(choices: CharacterChoices, rules: CreationRules, errors: Errors): void {
  const { count, options } = rules.skillChoice;
  if (choices.chosenSkills.length !== count) {
    errors.push({
      code: "SKILL_COUNT",
      message: `Choose exactly ${count} class skills (${choices.chosenSkills.length} chosen).`,
      path: "chosenSkills",
    });
  }
  choices.chosenSkills.forEach((skill, position) => {
    const path = `chosenSkills.${position}`;
    if (!options.includes(skill)) {
      errors.push({
        code: "SKILL_NOT_ALLOWED",
        message: `The skill "${skill}" is not offered by this class.`,
        path,
      });
    } else if (
      rules.grantedSkills.includes(skill) ||
      choices.chosenSkills.indexOf(skill) !== position
    ) {
      errors.push({
        code: "SKILL_DUPLICATE",
        message: `You are already proficient in the skill "${skill}".`,
        path,
      });
    }
  });
}

function validateExpertise(choices: CharacterChoices, rules: CreationRules, errors: Errors): void {
  if (choices.expertise.length !== rules.expertiseCount) {
    errors.push({
      code: "EXPERTISE_COUNT",
      message: `Choose exactly ${rules.expertiseCount} skills for expertise (${choices.expertise.length} chosen).`,
      path: "expertise",
    });
  }
  const proficient = [...rules.grantedSkills, ...choices.chosenSkills];
  choices.expertise.forEach((skill, position) => {
    if (!proficient.includes(skill) || choices.expertise.indexOf(skill) !== position) {
      errors.push({
        code: "EXPERTISE_NOT_PROFICIENT",
        message: `Expertise requires a proficient skill, chosen only once ("${skill}").`,
        path: `expertise.${position}`,
      });
    }
  });
}

function validateSubclass(choices: CharacterChoices, rules: CreationRules, errors: Errors): void {
  const { level, options } = rules.subclass;
  if (choices.level < level) {
    if (choices.subclass !== null) {
      errors.push({
        code: "SUBCLASS_TOO_EARLY",
        message: `The subclass is chosen at level ${level}.`,
        path: "subclass",
      });
    }
  } else if (choices.subclass === null) {
    errors.push({
      code: "SUBCLASS_REQUIRED",
      message: `Choose a subclass (from level ${level}).`,
      path: "subclass",
    });
  } else if (!options.includes(choices.subclass)) {
    errors.push({
      code: "SUBCLASS_NOT_ALLOWED",
      message: "This subclass does not exist for this class.",
      path: "subclass",
    });
  }
}

function validateSpellList(
  field: "cantrips" | "spells",
  choices: CharacterChoices,
  spellcasting: NonNullable<CreationRules["spellcasting"]>,
  maxLevel: number,
  errors: Errors,
): void {
  const chosen = choices[field];
  chosen.forEach((index, position) => {
    const path = `${field}.${position}`;
    const option = spellcasting.spellList.find((spell) => spell.index === index);
    const isCantrip = field === "cantrips";
    if (!option || (option.level === 0) !== isCantrip) {
      errors.push({
        code: "SPELL_NOT_ALLOWED",
        message: `The spell "${index}" is not on the class spell list.`,
        path,
      });
    } else if (!isCantrip && option.level > maxLevel) {
      errors.push({
        code: "SPELL_LEVEL_TOO_HIGH",
        message: `The spell "${index}" is level ${option.level}, above the highest available level ${maxLevel}.`,
        path,
      });
    } else if (chosen.indexOf(index) !== position) {
      errors.push({
        code: "SPELL_DUPLICATE",
        message: `The spell "${index}" is chosen twice.`,
        path,
      });
    }
  });
}

function validateSpells(choices: CharacterChoices, rules: CreationRules, errors: Errors): void {
  const spellcasting = rules.spellcasting;
  if (!spellcasting) {
    if (choices.cantrips.length > 0 || choices.spells.length > 0) {
      errors.push({
        code: "NOT_A_SPELLCASTER",
        message: "This class does not cast spells.",
        path: "spells",
      });
    }
    return;
  }
  if (choices.cantrips.length !== spellcasting.cantripsKnown) {
    errors.push({
      code: "CANTRIP_COUNT",
      message: `Choose exactly ${spellcasting.cantripsKnown} cantrips (${choices.cantrips.length} chosen).`,
      path: "cantrips",
    });
  }
  if (choices.spells.length > spellcasting.maxSpells) {
    errors.push({
      code: "SPELL_COUNT",
      message: `Choose at most ${spellcasting.maxSpells} spells (${choices.spells.length} chosen).`,
      path: "spells",
    });
  }
  const maxLevel = highestSpellLevel(spellSlots(spellcasting.progression, choices.level));
  validateSpellList("cantrips", choices, spellcasting, maxLevel, errors);
  validateSpellList("spells", choices, spellcasting, maxLevel, errors);
}

/**
 * Checks that a character's choices follow the rules. Returns the list of errors,
 * empty if everything is valid. The server applies it before saving; the web wizard
 * uses it to guide the player.
 */
export function validateCharacterChoices(
  choices: CharacterChoices,
  rules: CreationRules,
): ValidationError[] {
  if (!Number.isInteger(choices.level) || choices.level < MIN_LEVEL || choices.level > MAX_LEVEL) {
    return [
      {
        code: "LEVEL_OUT_OF_RANGE",
        message: `The level must be an integer between ${MIN_LEVEL} and ${MAX_LEVEL}.`,
        path: "level",
      },
    ];
  }
  const errors: Errors = [];
  validateBaseScores(choices, rules, errors);
  if (errors.length === 0) validateBonuses(choices, rules, errors);
  validateSkills(choices, rules, errors);
  validateExpertise(choices, rules, errors);
  validateSubclass(choices, rules, errors);
  validateSpells(choices, rules, errors);
  return errors;
}

/** Total point buy cost of an assignment, or `null` if a score is outside 8 to 15. */
export function pointBuyCost(scores: AbilityScores): number | null {
  let total = 0;
  for (const ability of ABILITIES) {
    const cost = POINT_BUY_COSTS[scores[ability]];
    if (cost === undefined) return null;
    total += cost;
  }
  return total;
}
