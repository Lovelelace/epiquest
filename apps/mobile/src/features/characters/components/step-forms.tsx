import type { WizardStep } from "@epiquest/schemas";
import type { DraftEditor } from "../use-draft";
import { AbilitiesStep } from "./AbilitiesStep";
import { EquipmentStep, SkillsStep, SpellsStep } from "./ChoiceSteps";
import { OriginStep } from "./OriginStep";
import { SummaryStep } from "./SummaryStep";

/** Draws a step's form. `onBlocked` says what is missing when the draft cannot tell. */
type StepForm = (
  editor: DraftEditor,
  onBlocked: (reason: string | null) => void,
  goTo: (step: WizardStep) => void,
) => React.JSX.Element;

/** The form of each step; their order, names and checks are shared with the web app. */
export const STEP_FORMS: Record<WizardStep, StepForm> = {
  species: (editor, onBlocked) => (
    <OriginStep key="species" choice="species" editor={editor} onBlocked={onBlocked} />
  ),
  class: (editor, onBlocked) => (
    <OriginStep key="class" choice="class" editor={editor} onBlocked={onBlocked} />
  ),
  background: (editor, onBlocked) => (
    <OriginStep key="background" choice="background" editor={editor} onBlocked={onBlocked} />
  ),
  // Starts over when a suggestion or the dice replace the scores.
  abilities: (editor) => <AbilitiesStep key={editor.revision} editor={editor} />,
  skills: (editor) => <SkillsStep editor={editor} />,
  equipment: (editor) => <EquipmentStep editor={editor} />,
  spells: (editor) => <SpellsStep editor={editor} />,
  summary: (editor, _, goTo) => <SummaryStep editor={editor} goTo={goTo} />,
};
