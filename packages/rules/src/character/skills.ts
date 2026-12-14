import type { Ability } from "../abilities.js";

/** The 18 SRD skills and their associated ability. */
export const SKILL_ABILITIES = {
  acrobatics: "dex",
  "animal-handling": "wis",
  arcana: "int",
  athletics: "str",
  deception: "cha",
  history: "int",
  insight: "wis",
  intimidation: "cha",
  investigation: "int",
  medicine: "wis",
  nature: "int",
  perception: "wis",
  performance: "cha",
  persuasion: "cha",
  religion: "int",
  "sleight-of-hand": "dex",
  stealth: "dex",
  survival: "wis",
} as const satisfies Record<string, Ability>;

export type Skill = keyof typeof SKILL_ABILITIES;

/** List of skills in a stable order. */
export const SKILLS = Object.keys(SKILL_ABILITIES) as Skill[]; // literal keys of the object above

export function isSkill(value: string): value is Skill {
  return Object.hasOwn(SKILL_ABILITIES, value);
}

/** Official SRD skill names, for display labels. */
export const SKILL_LABELS: Record<Skill, string> = {
  acrobatics: "Acrobatics",
  "animal-handling": "Animal Handling",
  arcana: "Arcana",
  athletics: "Athletics",
  deception: "Deception",
  history: "History",
  insight: "Insight",
  intimidation: "Intimidation",
  investigation: "Investigation",
  medicine: "Medicine",
  nature: "Nature",
  perception: "Perception",
  performance: "Performance",
  persuasion: "Persuasion",
  religion: "Religion",
  "sleight-of-hand": "Sleight of Hand",
  stealth: "Stealth",
  survival: "Survival",
};
