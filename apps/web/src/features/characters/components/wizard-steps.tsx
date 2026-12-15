import type {
  Character,
  CharacterDraft,
  CreationOptions,
  DraftChoices,
  WizardStep,
} from "@epiquest/schemas";
import type { ReactNode } from "react";
import { AbilitiesStep } from "./AbilitiesStep";
import { DependentChoicesNotice } from "./DependentChoicesNotice";
import { EquipmentStep } from "./EquipmentStep";
import { OriginStep } from "./OriginStep";
import { SkillsStep } from "./SkillsStep";
import { SpellsStep } from "./SpellsStep";
import { SummaryStep } from "./SummaryStep";

export interface StepContext {
  draft: CharacterDraft;
  update: (choices: Partial<DraftChoices>) => void;
  /** 4d6 ability score roll, made by the server. */
  rollAbilities: () => void;
  onCreated: (character: Character) => void;
  /** Opens another step, for example from the summary. */
  goTo: (step: WizardStep) => void;
  /** What the origin allows: null until species, class and background are chosen. */
  options: CreationOptions | null;
}

export interface WizardStepDefinition {
  id: WizardStep;
  label: string;
  /**
   * What is still missing before the wizard can move on, or null when the step is complete.
   * `options` is what the origin allows: null until species, class and background are chosen.
   */
  missing: (draft: CharacterDraft, options: CreationOptions | null) => string | null;
  render: (context: StepContext) => ReactNode;
}

/** Wizard steps, in order. Further steps are added here. */
export const WIZARD_STEPS: WizardStepDefinition[] = [
  {
    id: "species",
    label: "Species",
    missing: (draft) =>
      draft.choices.species === null
        ? "Choose a species (and its subspecies, if it has one) to continue."
        : null,
    render: ({ draft, update }) => (
      <OriginStep
        notice={<DependentChoicesNotice changed="species" draft={draft} />}
        entity="species"
        legend="Species"
        value={draft.choices.species}
        onChange={(species) => update({ species })}
      />
    ),
  },
  {
    id: "class",
    label: "Class",
    missing: (draft) => (draft.choices.class === null ? "Choose a class to continue." : null),
    render: ({ draft, update }) => (
      <OriginStep
        notice={<DependentChoicesNotice changed="class" draft={draft} />}
        entity="classes"
        legend="Class"
        value={draft.choices.class}
        onChange={(characterClass) => update({ class: characterClass })}
      />
    ),
  },
  {
    id: "background",
    label: "Background",
    missing: (draft) =>
      draft.choices.background === null ? "Choose a background to continue." : null,
    render: ({ draft, update }) => (
      <OriginStep
        notice={<DependentChoicesNotice changed="background" draft={draft} />}
        entity="backgrounds"
        legend="Background"
        value={draft.choices.background}
        onChange={(background) => update({ background })}
      />
    ),
  },
  {
    id: "abilities",
    label: "Ability scores",
    missing: (draft) =>
      draft.choices.baseAbilityScores === null
        ? "Assign the six ability score values to continue."
        : null,
    render: ({ draft, update, rollAbilities }) => (
      <AbilitiesStep
        key={draft.choices.abilityMethod ?? "none"}
        draft={draft}
        update={update}
        roll={rollAbilities}
      />
    ),
  },
  {
    id: "skills",
    label: "Skills",
    missing: missingSkills,
    render: ({ draft, update }) => <SkillsStep draft={draft} update={update} />,
  },
  {
    id: "equipment",
    label: "Equipment",
    missing: missingEquipment,
    render: ({ draft, update }) => <EquipmentStep draft={draft} update={update} />,
  },
  {
    id: "spells",
    label: "Spells",
    missing: missingSpells,
    render: ({ draft, update }) => <SpellsStep draft={draft} update={update} />,
  },
  {
    id: "summary",
    label: "Summary",
    missing: missingSummary,
    render: ({ draft, update, onCreated, goTo, options }) => (
      <SummaryStep
        draft={draft}
        options={options}
        update={update}
        onCreated={onCreated}
        goTo={goTo}
      />
    ),
  },
];

const ORIGIN_MISSING = "Choose a species, a class and a background first.";

function plural(count: number, word: string): string {
  return `${count} ${word}${count > 1 ? "s" : ""}`;
}

/** How many class skills the draft must choose: some offered skills may already be granted. */
export function skillsToChoose(options: CreationOptions): number {
  const choosable = options.skillChoice.options.filter(
    (skill) => !options.grantedSkills.includes(skill),
  );
  return Math.min(options.skillChoice.count, choosable.length);
}

/** How many 1st-level spells the draft must choose. */
export function spellsToChoose(options: CreationOptions): number {
  const spellcasting = options.spellcasting;
  if (!spellcasting) return 0;
  const levelled = spellcasting.spellList.filter((spell) => spell.level > 0).length;
  return Math.min(spellcasting.maxSpells, levelled);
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

/** The first step with something missing, or null when every step is complete. */
export function firstIncompleteStep(
  draft: CharacterDraft,
  options: CreationOptions | null,
): number | null {
  const index = WIZARD_STEPS.findIndex((step) => step.missing(draft, options) !== null);
  return index === -1 ? null : index;
}
