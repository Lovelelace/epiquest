import type { CharacterDraft } from "@epiquest/schemas";
import { getCreationOptions, updateDraft } from "./api";
import { classGuide } from "./class-guides";
import {
  suggestedEquipment,
  suggestedScores,
  suggestedSkills,
  suggestedSpells,
  spellsToChoose,
} from "./suggestions";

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

/**
 * Fills a draft with a preset: the origin first (the server clears the choices that depend on
 * it), then the scores, then the suggested choices the origin allows. Ends on the summary,
 * where the player checks everything and gives a name.
 */
export async function applyPreset(
  draftId: string,
  preset: CharacterPreset,
): Promise<CharacterDraft> {
  const guide = classGuide(preset.class);
  if (!guide) throw new Error(`No guide for the class ${preset.class}.`);
  await updateDraft(draftId, {
    choices: {
      species: preset.species,
      class: preset.class,
      background: preset.background,
      abilityMethod: "standard-array",
    },
  });
  await updateDraft(draftId, { choices: { baseAbilityScores: suggestedScores(guide) } });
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
