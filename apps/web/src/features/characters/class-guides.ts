import type { Ability, Skill } from "@epiquest/rules";

/** How much there is to learn before playing the class comfortably. */
export type Difficulty = "easy" | "medium" | "advanced";

export const DIFFICULTY_NAMES: Record<Difficulty, string> = {
  easy: "Easy to play",
  medium: "Some rules to learn",
  advanced: "For players who know the rules",
};

/**
 * Advice for new players, per SRD class. Every suggestion is checked against what the
 * server offers (`CreationOptions`) before it is used: a slug the SRD lacks is skipped.
 */
export interface ClassGuide {
  name: string;
  summary: string;
  difficulty: Difficulty;
  /** The six abilities, most important first: the order the standard array follows. */
  abilityPriority: [Ability, Ability, Ability, Ability, Ability, Ability];
  /** Why that order, in one sentence. */
  abilityReason: string;
  skills: Skill[];
  expertise?: Skill[];
  /** Labels of the preferred option in each equipment choice. */
  equipment: string[];
  cantrips?: string[];
  spells?: string[];
}

export const CLASS_GUIDES: Record<string, ClassGuide> = {
  barbarian: {
    name: "Barbarian",
    summary: "A tough melee fighter who rages to hit harder and shrug off damage.",
    difficulty: "easy",
    abilityPriority: ["str", "con", "dex", "wis", "cha", "int"],
    abilityReason:
      "Strength makes your attacks hit and hurt; Constitution adds hit points and, without armor, Armor Class.",
    skills: ["athletics", "perception", "survival"],
    equipment: ["1 × Greataxe", "2 × Handaxe"],
  },
  bard: {
    name: "Bard",
    summary: "An inspiring performer with magic, healing and a skill for every situation.",
    difficulty: "medium",
    abilityPriority: ["cha", "dex", "con", "wis", "int", "str"],
    abilityReason: "Charisma powers your spells; Dexterity protects you in light armor.",
    skills: ["persuasion", "deception", "performance", "perception", "stealth"],
    equipment: ["1 × Rapier", "1 × Diplomat's Pack", "1 × Lute"],
    cantrips: ["vicious-mockery", "minor-illusion"],
    spells: ["healing-word", "sleep", "charm-person", "thunderwave"],
  },
  cleric: {
    name: "Cleric",
    summary: "A divine spellcaster who heals and protects, armored enough for the front line.",
    difficulty: "medium",
    abilityPriority: ["wis", "con", "str", "dex", "cha", "int"],
    abilityReason:
      "Wisdom powers your spells; Constitution keeps you standing when you fight up close.",
    skills: ["medicine", "persuasion", "history"],
    equipment: [
      "1 × Mace",
      "1 × Scale Mail",
      "1 × Crossbow, light, 20 × Crossbow bolt",
      "1 × Priest's Pack",
      "1 × Emblem",
    ],
    cantrips: ["sacred-flame", "guidance", "spare-the-dying"],
    spells: ["cure-wounds", "bless", "guiding-bolt", "healing-word", "shield-of-faith"],
  },
  druid: {
    name: "Druid",
    summary: "A nature spellcaster: healing, spells that control the battlefield, animal shapes.",
    difficulty: "advanced",
    abilityPriority: ["wis", "con", "dex", "int", "cha", "str"],
    abilityReason: "Wisdom powers your spells; Constitution helps you keep your concentration.",
    skills: ["perception", "nature", "medicine"],
    equipment: ["1 × Shield", "1 × Scimitar", "1 × Wooden staff"],
    cantrips: ["produce-flame", "guidance"],
    spells: ["goodberry", "cure-wounds", "entangle", "healing-word", "faerie-fire"],
  },
  fighter: {
    name: "Fighter",
    summary: "A weapon and armor expert, the simplest class to start with.",
    difficulty: "easy",
    abilityPriority: ["str", "con", "dex", "wis", "cha", "int"],
    abilityReason:
      "Strength makes your weapon attacks hit and hurt; Constitution gives more hit points.",
    skills: ["athletics", "perception", "intimidation"],
    equipment: [
      "1 × Chain Mail",
      "2 × Longsword",
      "1 × Crossbow, light, 20 × Crossbow bolt",
      "1 × Explorer's Pack",
    ],
  },
  monk: {
    name: "Monk",
    summary: "A fast unarmed fighter who dodges blows and strikes several times a turn.",
    difficulty: "medium",
    abilityPriority: ["dex", "wis", "con", "str", "int", "cha"],
    abilityReason:
      "Dexterity powers your blows; Dexterity and Wisdom together make your Armor Class.",
    skills: ["acrobatics", "stealth", "athletics"],
    equipment: ["1 × Shortsword", "1 × Explorer's Pack"],
  },
  paladin: {
    name: "Paladin",
    summary: "An armored holy warrior who heals with a touch and, from level 2, smites foes.",
    difficulty: "easy",
    abilityPriority: ["str", "cha", "con", "wis", "dex", "int"],
    abilityReason: "Strength for your attacks, Charisma for your spells and, later, your auras.",
    skills: ["athletics", "persuasion", "intimidation"],
    equipment: ["2 × Longsword", "5 × Javelin", "1 × Priest's Pack", "1 × Emblem"],
  },
  ranger: {
    name: "Ranger",
    summary: "A hunter and explorer, at ease with a bow and in the wild; spells from level 2.",
    difficulty: "medium",
    abilityPriority: ["dex", "wis", "con", "str", "int", "cha"],
    abilityReason: "Dexterity for bow and finesse attacks, Wisdom for your spells from level 2.",
    skills: ["perception", "stealth", "survival", "nature"],
    equipment: ["1 × Leather Armor", "2 × Shortsword", "1 × Explorer's Pack"],
  },
  rogue: {
    name: "Rogue",
    summary: "A stealthy expert who strikes hard with Sneak Attack and masters many skills.",
    difficulty: "easy",
    abilityPriority: ["dex", "con", "wis", "int", "cha", "str"],
    abilityReason: "Dexterity powers your attacks, your Armor Class and your stealth.",
    skills: ["stealth", "perception", "sleight-of-hand", "acrobatics", "investigation"],
    expertise: ["stealth", "perception"],
    equipment: ["1 × Rapier", "1 × Shortbow, 20 × Arrow", "1 × Burglar's Pack"],
  },
  sorcerer: {
    name: "Sorcerer",
    summary: "A born spellcaster: few spells, but strong ones.",
    difficulty: "medium",
    abilityPriority: ["cha", "con", "dex", "wis", "int", "str"],
    abilityReason:
      "Charisma powers your spells; Constitution gives hit points and keeps your concentration.",
    skills: ["persuasion", "arcana", "deception"],
    equipment: [
      "1 × Crossbow, light, 20 × Crossbow bolt",
      "1 × Component pouch",
      "1 × Explorer's Pack",
    ],
    cantrips: ["fire-bolt", "ray-of-frost", "mage-hand", "prestidigitation", "light"],
    spells: ["magic-missile", "shield", "sleep", "burning-hands"],
  },
  warlock: {
    name: "Warlock",
    summary: "A spellcaster bound to a patron; Eldritch Blast makes the class simple to play.",
    difficulty: "medium",
    abilityPriority: ["cha", "con", "dex", "wis", "int", "str"],
    abilityReason:
      "Charisma powers your spells; Constitution gives hit points and keeps your concentration.",
    skills: ["deception", "arcana", "investigation"],
    equipment: [
      "1 × Crossbow, light, 20 × Crossbow bolt",
      "1 × Component pouch",
      "1 × Scholar's Pack",
      "1 × Dagger",
    ],
    cantrips: ["eldritch-blast", "mage-hand", "minor-illusion"],
    spells: ["hellish-rebuke", "charm-person", "protection-from-evil-and-good"],
  },
  wizard: {
    name: "Wizard",
    summary: "A scholar with the largest spell list; fragile, so it needs careful play.",
    difficulty: "advanced",
    abilityPriority: ["int", "con", "dex", "wis", "cha", "str"],
    abilityReason:
      "Intelligence powers your spells; Constitution and Dexterity keep a fragile caster alive.",
    skills: ["arcana", "investigation", "history"],
    equipment: ["1 × Quarterstaff", "1 × Component pouch", "1 × Scholar's Pack"],
    cantrips: ["fire-bolt", "mage-hand", "ray-of-frost", "light"],
    spells: ["magic-missile", "shield", "sleep", "mage-armor", "burning-hands", "find-familiar"],
  },
};

export function classGuide(slug: string | null): ClassGuide | null {
  return slug ? (CLASS_GUIDES[slug] ?? null) : null;
}
