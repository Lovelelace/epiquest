import { type Skill, SKILLS } from "@epiquest/rules";
import type { Character } from "@epiquest/schemas";
import { CHARACTER_ID } from "./test-server";

const none = { modifier: 0, proficiency: "none" } as const;

/** Level 1 high elf wizard, as returned by the API. */
export const ELARA: Character = {
  id: CHARACTER_ID,
  name: "Elara",
  level: 1,
  species: { slug: "high-elf", name: "High Elf" },
  class: { slug: "wizard", name: "Wizard" },
  background: { slug: "acolyte", name: "Acolyte" },
  subclass: null,
  statistics: {
    level: 1,
    abilityScores: { str: 8, dex: 15, con: 14, int: 16, wis: 12, cha: 10 },
    abilityModifiers: { str: -1, dex: 2, con: 2, int: 3, wis: 1, cha: 0 },
    proficiencyBonus: 2,
    savingThrows: {
      str: none,
      dex: none,
      con: none,
      int: { modifier: 5, proficiency: "proficient" },
      wis: none,
      cha: none,
    },
    skills: {
      ...(Object.fromEntries(SKILLS.map((skill) => [skill, none])) as Record<Skill, typeof none>),
      arcana: { modifier: 5, proficiency: "proficient" },
    },
    armorClass: 12,
    hasStealthDisadvantage: false,
    hitPointMaximum: 8,
    hitDice: { die: 6, count: 1 },
    initiative: 2,
    speed: 30,
    passivePerception: 13,
    spellcasting: { ability: "int", saveDc: 13, attackBonus: 5, slots: { slots: [2], pact: null } },
    carrying: { weight: 10, capacity: 120, encumbrance: "none" },
  },
  state: {
    currentHitPoints: 5,
    temporaryHitPoints: 0,
    hitDiceRemaining: 1,
    spellSlotsUsed: [0],
    pactSlotsUsed: 0,
    money: { cp: 0, sp: 0, ep: 0, gp: 15, pp: 0 },
    inventory: [
      { slug: "quarterstaff", name: "Quarterstaff", quantity: 1, weight: 4, isEquipped: true },
    ],
    notes: "",
  },
  features: [{ slug: "arcane-recovery", name: "Arcane Recovery", level: 1 }],
  cantrips: [{ slug: "light", name: "Light" }],
  spells: [{ slug: "shield", name: "Shield", level: 1 }],
  attacks: [
    {
      slug: "quarterstaff",
      name: "Quarterstaff",
      attackBonus: 1,
      damage: "1d6 - 1",
      damageType: "Bludgeoning",
    },
  ],
  createdAt: "2026-12-22T10:00:00.000Z",
  updatedAt: "2026-12-22T10:00:00.000Z",
};
