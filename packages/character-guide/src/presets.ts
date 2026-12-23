import type { Ability } from "@epiquest/rules";
import type { CharacterDraft, CharacterDraftUpdate, CreationOptions } from "@epiquest/schemas";
import { classGuide } from "./class-guides.js";
import {
  strongestPointBuy,
  suggestedEquipment,
  suggestedSkills,
  suggestedSpells,
  spellsToChoose,
} from "./suggestions.js";

/** A ready-made character: an origin, then the class suggestions for every other step. */
export interface CharacterPreset {
  id: string;
  title: string;
  /** Species and class, as shown to the player. */
  origin: string;
  pitch: string;
  species: string;
  class: string;
  background: string;
}

export const CHARACTER_PRESETS: CharacterPreset[] = [
  {
    id: "soldier",
    title: "Sturdy soldier",
    origin: "Human fighter",
    pitch: "Heavy armor and a sword: holds the line and is hard to bring down.",
    species: "human",
    class: "fighter",
    background: "acolyte",
  },
  {
    id: "berserker",
    title: "Raging warrior",
    origin: "Half-orc barbarian",
    pitch: "Hits very hard with a greataxe and keeps fighting when others fall.",
    species: "half-orc",
    class: "barbarian",
    background: "acolyte",
  },
  {
    id: "scout",
    title: "Silent scout",
    origin: "Lightfoot halfling rogue",
    pitch: "Sneaks, picks locks and strikes from the shadows with Sneak Attack.",
    species: "lightfoot-halfling",
    class: "rogue",
    background: "acolyte",
  },
  {
    id: "healer",
    title: "Healing priest",
    origin: "Hill dwarf cleric",
    pitch: "Heals the group, wears armor and casts protective spells.",
    species: "hill-dwarf",
    class: "cleric",
    background: "acolyte",
  },
  {
    id: "mage",
    title: "Arcane scholar",
    origin: "High elf wizard",
    pitch: "Casts the most varied spells, from Magic Missile to Sleep, but must stay out of reach.",
    species: "high-elf",
    class: "wizard",
    background: "acolyte",
  },
];

/** Species bonuses from the creation options, by ability. */
export function bonusesFrom(options: CreationOptions): Partial<Record<Ability, number>> {
  const bonuses: Partial<Record<Ability, number>> = {};
  for (const bonus of options.originBonuses) {
    bonuses[bonus.ability] = (bonuses[bonus.ability] ?? 0) + bonus.amount;
  }
  return bonuses;
}

/** The two API calls a build needs. Each app passes its own: this package makes no request. */
export interface DraftApi {
  getCreationOptions: (draftId: string) => Promise<CreationOptions>;
  updateDraft: (draftId: string, update: CharacterDraftUpdate) => Promise<CharacterDraft>;
}

/**
 * Fills a draft with the strongest build for a species and class: the origin first (the
 * server clears the choices that depend on it), then the optimized point buy, then the
 * suggested choices they allow. Ends on the summary, where the player checks
 * everything and gives a name.
 */
export async function applyBuild(
  { getCreationOptions, updateDraft }: DraftApi,
  draftId: string,
  build: { species: string; class: string; background: string },
): Promise<CharacterDraft> {
  const guide = classGuide(build.class);
  if (!guide) throw new Error(`No guide for the class ${build.class}.`);
  await updateDraft(draftId, {
    choices: {
      species: build.species,
      class: build.class,
      background: build.background,
      abilityMethod: "point-buy",
    },
  });
  // The scores go first: they set how many spells a cleric or a wizard prepares.
  const origin = await getCreationOptions(draftId);
  await updateDraft(draftId, {
    choices: { baseAbilityScores: strongestPointBuy(guide, bonusesFrom(origin)) },
  });
  const options = await getCreationOptions(draftId);
  return updateDraft(draftId, {
    step: "summary",
    choices: {
      ...suggestedSkills(guide, options),
      equipment: suggestedEquipment(guide, options),
      ...suggestedSpells(guide, options, spellsToChoose(options)),
      subclass: options.subclass.level <= 1 ? (options.subclass.options[0]?.slug ?? null) : null,
    },
  });
}

/** Fills a draft with a ready-made character. */
export function applyPreset(
  api: DraftApi,
  draftId: string,
  preset: CharacterPreset,
): Promise<CharacterDraft> {
  return applyBuild(api, draftId, preset);
}
