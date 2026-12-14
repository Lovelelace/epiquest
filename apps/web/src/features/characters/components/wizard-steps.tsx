import type { Character, CharacterDraft, DraftChoices, WizardStep } from "@epiquest/schemas";
import type { ReactNode } from "react";
import { AbilitiesStep } from "./AbilitiesStep";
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
}

export interface WizardStepDefinition {
  id: WizardStep;
  label: string;
  /** Can the wizard move on to the next step? */
  isComplete: (draft: CharacterDraft) => boolean;
  blockedMessage: string;
  render: (context: StepContext) => ReactNode;
}

/** Wizard steps, in order. Further steps are added here. */
export const WIZARD_STEPS: WizardStepDefinition[] = [
  {
    id: "species",
    label: "Species",
    isComplete: (draft) => draft.choices.species !== null,
    blockedMessage: "Choose a species (and its subspecies, if it has one) to continue.",
    render: ({ draft, update }) => (
      <OriginStep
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
    isComplete: (draft) => draft.choices.class !== null,
    blockedMessage: "Choose a class to continue.",
    render: ({ draft, update }) => (
      <OriginStep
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
    isComplete: (draft) => draft.choices.background !== null,
    blockedMessage: "Choose a background to continue.",
    render: ({ draft, update }) => (
      <OriginStep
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
    isComplete: (draft) => draft.choices.baseAbilityScores !== null,
    blockedMessage: "Assign the six ability score values to continue.",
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
    isComplete: (draft) => draft.choices.chosenSkills.length > 0,
    blockedMessage: "Choose your class skills to continue.",
    render: ({ draft, update }) => <SkillsStep draft={draft} update={update} />,
  },
  {
    id: "equipment",
    label: "Equipment",
    isComplete: () => true,
    blockedMessage: "",
    render: ({ draft, update }) => <EquipmentStep draft={draft} update={update} />,
  },
  {
    id: "spells",
    label: "Spells",
    isComplete: () => true,
    blockedMessage: "",
    render: ({ draft, update }) => <SpellsStep draft={draft} update={update} />,
  },
  {
    id: "summary",
    label: "Summary",
    isComplete: () => true,
    blockedMessage: "",
    render: ({ draft, update, onCreated }) => (
      <SummaryStep draft={draft} update={update} onCreated={onCreated} />
    ),
  },
];
