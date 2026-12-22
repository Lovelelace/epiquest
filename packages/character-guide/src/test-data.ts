import { EMPTY_DRAFT_CHOICES, type CharacterDraft, type CreationOptions } from "@epiquest/schemas";

/** A draft with the given choices, for the tests. */
export function draftWith(
  choices: Partial<CharacterDraft["choices"]> = {},
  rest: Partial<CharacterDraft> = {},
): CharacterDraft {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    step: "species",
    choices: { ...EMPTY_DRAFT_CHOICES, ...choices },
    abilityRolls: null,
    updatedAt: "2026-12-22T10:00:00.000Z",
    ...rest,
  };
}

/** What a high elf wizard may choose, shortened. */
export const WIZARD_OPTIONS: CreationOptions = {
  skillChoice: { count: 2, options: ["arcana", "history", "insight", "investigation"] },
  grantedSkills: ["perception", "insight", "religion"],
  expertiseCount: 0,
  originBonuses: [
    { ability: "dex", amount: 2, source: "species" },
    { ability: "int", amount: 1, source: "species" },
  ],
  subclass: { level: 2, options: [{ slug: "evocation", name: "Evocation" }] },
  spellcasting: {
    ability: "int",
    cantripsKnown: 2,
    maxSpells: 2,
    maxSpellLevel: 1,
    spellList: [
      { slug: "fire-bolt", name: "Fire Bolt", level: 0 },
      { slug: "light", name: "Light", level: 0 },
      { slug: "mage-hand", name: "Mage Hand", level: 0 },
      { slug: "magic-missile", name: "Magic Missile", level: 1 },
      { slug: "shield", name: "Shield", level: 1 },
      { slug: "sleep", name: "Sleep", level: 1 },
    ],
  },
  fixedEquipment: [],
  equipmentChoices: [
    {
      description: "(a) a quarterstaff or (b) a dagger",
      options: [
        { label: "1 × Quarterstaff", items: [] },
        { label: "1 × Dagger", items: [] },
      ],
    },
  ],
};
