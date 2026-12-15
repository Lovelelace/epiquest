import type { Skill } from "@epiquest/rules";

/**
 * Optimization advice ("meta") for levels 1 to 5 with the SRD 5.1 options only. It reflects
 * the usual community consensus, not a rule: every class and species is playable.
 */

export type Tier = "S" | "A" | "B";

export const TIER_NAMES: Record<Tier, string> = {
  S: "Strongest",
  A: "Strong",
  B: "Solid, but less efficient",
};

/** Class ranking, strongest first, with the reason. */
export const CLASS_RANKING: { slug: string; tier: Tier; reason: string }[] = [
  {
    slug: "cleric",
    tier: "S",
    reason:
      "Armor, healing and Bless from level 1, Spirit Guardians at level 5: the strongest class at low levels.",
  },
  {
    slug: "wizard",
    tier: "S",
    reason:
      "The largest spell list: Sleep ends level-1 fights, Shield keeps you alive, Fireball at level 5.",
  },
  {
    slug: "paladin",
    tier: "S",
    reason:
      "Heavy armor, healing and Divine Smite from level 2: the best burst damage, Extra Attack at 5.",
  },
  {
    slug: "druid",
    tier: "A",
    reason: "Entangle and Faerie Fire control fights; Wild Shape gives extra hit points.",
  },
  {
    slug: "bard",
    tier: "A",
    reason: "Bardic Inspiration, Healing Word and the most skills: strong everywhere.",
  },
  {
    slug: "fighter",
    tier: "A",
    reason:
      "The best armor class, Second Wind, Action Surge at 2 and Extra Attack at 5: very reliable.",
  },
  {
    slug: "barbarian",
    tier: "A",
    reason: "Rage halves weapon damage taken: the hardest character to bring down early on.",
  },
  {
    slug: "sorcerer",
    tier: "A",
    reason: "Few spells known but strong ones; Metamagic from level 3.",
  },
  {
    slug: "rogue",
    tier: "B",
    reason:
      "Sneak Attack and Expertise are great, but damage falls behind once others get Extra Attack.",
  },
  {
    slug: "warlock",
    tier: "B",
    reason: "Eldritch Blast is excellent, but the SRD lacks Hex and gives few spell slots.",
  },
  {
    slug: "monk",
    tier: "B",
    reason: "Mobile and accurate, but needs three good abilities and has few hit points.",
  },
  {
    slug: "ranger",
    tier: "B",
    reason: "Good with a bow, but the SRD ranger's features rarely come up at the table.",
  },
];

/** The strongest SRD species for each class, with the reason. */
export const BEST_SPECIES: Record<string, { species: string; name: string; reason: string }> = {
  barbarian: {
    species: "half-orc",
    name: "Half-Orc",
    reason:
      "+2 Strength, +1 Constitution, Relentless Endurance and Savage Attacks with a greataxe.",
  },
  bard: {
    species: "tiefling",
    name: "Tiefling",
    reason: "+2 Charisma for your spells, fire resistance and free spells.",
  },
  cleric: {
    species: "hill-dwarf",
    name: "Hill Dwarf",
    reason: "+1 Wisdom, +2 Constitution and 1 extra hit point per level: a very tough healer.",
  },
  druid: {
    species: "hill-dwarf",
    name: "Hill Dwarf",
    reason: "+1 Wisdom, +2 Constitution to keep concentration, extra hit points.",
  },
  fighter: {
    species: "half-orc",
    name: "Half-Orc",
    reason: "+2 Strength, +1 Constitution, Relentless Endurance keeps you up once a day.",
  },
  monk: {
    species: "lightfoot-halfling",
    name: "Lightfoot Halfling",
    reason: "+2 Dexterity and Lucky, which rerolls every natural 1.",
  },
  paladin: {
    species: "dragonborn",
    name: "Dragonborn",
    reason: "+2 Strength and +1 Charisma: both paladin abilities, plus a breath weapon.",
  },
  ranger: {
    species: "high-elf",
    name: "High Elf",
    reason: "+2 Dexterity, free Perception and darkvision.",
  },
  rogue: {
    species: "lightfoot-halfling",
    name: "Lightfoot Halfling",
    reason: "+2 Dexterity, Lucky and Naturally Stealthy: hides behind allies.",
  },
  sorcerer: {
    species: "tiefling",
    name: "Tiefling",
    reason: "+2 Charisma for your spells, fire resistance and free spells.",
  },
  warlock: {
    species: "tiefling",
    name: "Tiefling",
    reason: "+2 Charisma for Eldritch Blast, fire resistance and free spells.",
  },
  wizard: {
    species: "rock-gnome",
    name: "Rock Gnome",
    reason:
      "+2 Intelligence and Gnome Cunning: advantage on Intelligence, Wisdom and Charisma saves against magic.",
  },
};

/** Why each skill is worth taking. */
export const SKILL_REASONS: Record<Skill, string> = {
  perception: "the most rolled check; passive Perception spots ambushes",
  stealth: "surprise attacks and safe scouting",
  athletics: "grapples, shoves and climbing",
  acrobatics: "escaping grapples and keeping your balance",
  insight: "spots lies in every conversation",
  persuasion: "the main social skill",
  deception: "talks your way past guards",
  intimidation: "a quick way to make enemies talk",
  investigation: "finds traps and clues",
  arcana: "identifies magic and monsters",
  history: "lore about places and people",
  nature: "lore about beasts and plants",
  religion: "lore about gods and undead",
  medicine: "stabilizes allies without magic",
  survival: "tracking and finding your way",
  "animal-handling": "calms mounts and beasts",
  "sleight-of-hand": "picks pockets, hides objects",
  performance: "entertains crowds, earns money",
};

/** Why each suggested spell is strong. */
export const SPELL_REASONS: Record<string, string> = {
  "fire-bolt": "1d10 damage, the best damage cantrip",
  "ray-of-frost": "damage that also slows the target by 10 feet",
  "mage-hand": "handles traps and objects from a distance",
  light: "light without a free hand",
  prestidigitation: "many small useful effects",
  "minor-illusion": "creates cover and distractions",
  "vicious-mockery": "damage and disadvantage on the target's next attack",
  "eldritch-blast": "1d10 force at 120 feet, the best warlock cantrip",
  "sacred-flame": "a Dexterity save that ignores cover",
  guidance: "+1d4 to any check, as often as you like",
  "spare-the-dying": "stabilizes a fallen ally at range of touch",
  "produce-flame": "light and a ranged attack",
  shield: "+5 Armor Class as a reaction: keeps a caster alive",
  sleep: "ends most level-1 fights alone, no saving throw",
  "find-familiar": "a scout that gives advantage with the Help action",
  "mage-armor": "Armor Class 13 + Dexterity for 8 hours",
  "magic-missile": "damage that never misses",
  "burning-hands": "damage to several enemies at once",
  bless: "+1d4 to attacks and saves for three allies: the best level-1 buff",
  "healing-word": "heals at range as a bonus action and picks up fallen allies",
  "guiding-bolt": "4d6 damage and advantage on the next attack",
  "cure-wounds": "the biggest level-1 heal",
  "shield-of-faith": "+2 Armor Class on an ally",
  entangle: "restrains a whole group of enemies",
  "faerie-fire": "advantage for the whole party against the targets",
  goodberry: "ten small heals that last a day",
  thunderwave: "damage and pushes enemies away",
  "charm-person": "turns a hostile person friendly",
  "hellish-rebuke": "punishes whoever hits you",
  "protection-from-evil-and-good": "protection against fiends, undead and more",
};

/** Why the suggested equipment is the strongest for each class. */
export const EQUIPMENT_REASONS: Record<string, string> = {
  barbarian:
    "A greataxe (1d12) is the biggest hit, and Savage Attacks adds an extra die on criticals.",
  bard: "A rapier is the best finesse weapon (1d8 with Dexterity).",
  cleric: "Scale mail gives 14 + Dexterity (max +2) Armor Class without needing Strength.",
  druid: "A wooden shield adds +2 Armor Class.",
  fighter: "Chain mail gives 16 Armor Class, the best at level 1; a light crossbow for range.",
  monk: "A shortsword is a monk weapon that uses Dexterity.",
  paladin: "Two longswords (1d8 or 1d10 with two hands) and javelins to throw.",
  ranger: "Leather armor keeps your Dexterity bonus whole; two shortswords for two attacks.",
  rogue: "A rapier (1d8) and a shortbow: Sneak Attack works in melee and at range.",
  sorcerer: "A light crossbow (1d8) before your spells take over.",
  warlock: "A light crossbow (1d8) before Eldritch Blast takes over.",
  wizard: "A component pouch frees a hand; a quarterstaff for close defense.",
};
