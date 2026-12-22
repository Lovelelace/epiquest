import type { WizardStep } from "@epiquest/schemas";
import { Alert } from "../../../shared/components";
import type { DraftEditor } from "../use-draft";
import { AbilitiesStep } from "./AbilitiesStep";
import { OriginStep } from "./OriginStep";

const later = () => (
  <Alert title="This step is not in the app yet">
    Your draft is saved: you will find it here when the step arrives.
  </Alert>
);

/** Draws a step's form. `onBlocked` says what is missing when the draft cannot tell. */
type StepForm = (
  editor: DraftEditor,
  onBlocked: (reason: string | null) => void,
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
  skills: later,
  equipment: later,
  spells: later,
  summary: later,
};
