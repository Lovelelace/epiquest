import type { CharacterDraft, CreationOptions, WizardStep } from "@epiquest/schemas";
import { skillsToChoose, spellsToChoose } from "./suggestions.js";

export interface CreationStep {
  id: WizardStep;
  label: string;
  /**
   * What is still missing before moving on, or null when the step is complete. `options` is what
   * the origin allows: null until species, class and background are chosen.
   */
  missing: (draft: CharacterDraft, options: CreationOptions | null) => string | null;
}

/** The steps of a character's creation, in order. Further steps are added here. */
export const CREATION_STEPS: CreationStep[] = [
  {
    id: "species",
    label: "Species",
    missing: (draft) =>
      draft.choices.species === null
        ? "Choose a species (and its subspecies, if it has one) to continue."
        : null,
  },
  {
    id: "class",
    label: "Class",
    missing: (draft) => (draft.choices.class === null ? "Choose a class to continue." : null),
  },
  {
    id: "background",
    label: "Background",
    missing: (draft) =>
      draft.choices.background === null ? "Choose a background to continue." : null,
  },
  {
    id: "abilities",
    label: "Ability scores",
    missing: (draft) =>
      draft.choices.baseAbilityScores === null
        ? "Assign the six ability score values to continue."
        : null,
  },
  {
    id: "skills",
    label: "Skills",
    missing: missingSkills,
  },
  {
    id: "equipment",
    label: "Equipment",
    missing: missingEquipment,
  },
  {
    id: "spells",
    label: "Spells",
    missing: missingSpells,
  },
  {
    id: "summary",
    label: "Summary",
    missing: missingSummary,
  },
];

/** The first step with something missing, or null when every step is complete. */
export function firstIncompleteStep(
  draft: CharacterDraft,
  options: CreationOptions | null,
): number | null {
  const index = CREATION_STEPS.findIndex((step) => step.missing(draft, options) !== null);
  return index === -1 ? null : index;
}

const ORIGIN_MISSING = "Choose a species, a class and a background first.";

function plural(count: number, word: string): string {
  return `${count} ${word}${count > 1 ? "s" : ""}`;
}

function missingSkills(draft: CharacterDraft, options: CreationOptions | null): string | null {
  if (!options) return ORIGIN_MISSING;
  const skills = skillsToChoose(options) - draft.choices.chosenSkills.length;
  if (skills > 0) return `Choose ${plural(skills, "more class skill")} to continue.`;
  const expertise = options.expertiseCount - draft.choices.expertise.length;
  if (expertise > 0) return `Choose ${plural(expertise, "more expertise skill")} to continue.`;
  return null;
}

function missingEquipment(draft: CharacterDraft, options: CreationOptions | null): string | null {
  if (!options) return ORIGIN_MISSING;
  return draft.choices.equipment.length < options.equipmentChoices.length
    ? "Choose one option for each equipment choice to continue."
    : null;
}

function missingSpells(draft: CharacterDraft, options: CreationOptions | null): string | null {
  if (!options) return ORIGIN_MISSING;
  const spellcasting = options.spellcasting;
  if (!spellcasting) return null;
  const cantrips = spellcasting.cantripsKnown - draft.choices.cantrips.length;
  if (cantrips > 0) return `Choose ${plural(cantrips, "more cantrip")} to continue.`;
  const spells = spellsToChoose(options) - draft.choices.spells.length;
  if (spells > 0) return `Choose ${plural(spells, "more 1st-level spell")} to continue.`;
  return null;
}

function missingSummary(draft: CharacterDraft, options: CreationOptions | null): string | null {
  if (!draft.choices.name) return "Give your character a name.";
  if (options && options.subclass.level <= 1 && !draft.choices.subclass) {
    return "Choose a subclass.";
  }
  return null;
}
