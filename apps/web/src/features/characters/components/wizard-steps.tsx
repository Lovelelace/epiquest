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
  /** Goes up when a suggestion replaces choices: steps that keep local state start over. */
  revision: number;
}

/** The form of each step; their order, names and checks are shared with the mobile app. */
export const STEP_FORMS: Record<WizardStep, (context: StepContext) => ReactNode> = {
  species: ({ draft, update }) => (
    <OriginStep
      notice={<DependentChoicesNotice changed="species" draft={draft} />}
      entity="species"
      legend="Species"
      value={draft.choices.species}
      onChange={(species) => update({ species })}
    />
  ),
  class: ({ draft, update }) => (
    <OriginStep
      notice={<DependentChoicesNotice changed="class" draft={draft} />}
      entity="classes"
      legend="Class"
      value={draft.choices.class}
      onChange={(characterClass) => update({ class: characterClass })}
    />
  ),
  background: ({ draft, update }) => (
    <OriginStep
      notice={<DependentChoicesNotice changed="background" draft={draft} />}
      entity="backgrounds"
      legend="Background"
      value={draft.choices.background}
      onChange={(background) => update({ background })}
    />
  ),
  abilities: ({ draft, update, rollAbilities, revision }) => (
    <AbilitiesStep
      key={`${draft.choices.abilityMethod ?? "none"}-${revision}`}
      draft={draft}
      update={update}
      roll={rollAbilities}
    />
  ),
  skills: ({ draft, update }) => <SkillsStep draft={draft} update={update} />,
  equipment: ({ draft, update }) => <EquipmentStep draft={draft} update={update} />,
  spells: ({ draft, update }) => <SpellsStep draft={draft} update={update} />,
  summary: ({ draft, update, onCreated, goTo, options }) => (
    <SummaryStep
      draft={draft}
      options={options}
      update={update}
      onCreated={onCreated}
      goTo={goTo}
    />
  ),
};
