"use client";

import { classGuide, DIFFICULTY_NAMES, STEP_GUIDES } from "@epiquest/character-guide";
import type {
  CharacterDraft,
  CharacterDraftUpdate,
  CreationOptions,
  WizardStep,
} from "@epiquest/schemas";
import { BuildAdvice } from "./BuildAdvice";

interface StepGuideProps {
  step: WizardStep;
  draft: CharacterDraft;
  options: CreationOptions | null;
  apply: (updates: CharacterDraftUpdate[], message: string) => void;
  applyBuild: (species: string) => void;
}

/** Why the step matters, the strongest choice for the chosen class and tips. */
export function StepGuide({ step, draft, options, apply, applyBuild }: StepGuideProps) {
  const guide = STEP_GUIDES[step];
  const chosenClass = classGuide(draft.choices.class);
  const titleId = `guide-${step}`;
  return (
    <div
      role="group"
      aria-labelledby={titleId}
      className="grid gap-2 rounded border border-slate-300 bg-slate-50 p-4 text-slate-900"
    >
      <h3 id={titleId} className="font-semibold">
        Why this step matters
      </h3>
      <p>{guide.why}</p>
      {step === "class" && chosenClass && (
        <p>
          <strong>{chosenClass.name}:</strong> {chosenClass.summary}{" "}
          <span className="font-medium">{DIFFICULTY_NAMES[chosenClass.difficulty]}.</span>
        </p>
      )}
      <BuildAdvice
        step={step}
        draft={draft}
        options={options}
        apply={apply}
        applyBuild={applyBuild}
      />
      <details>
        <summary className="cursor-pointer font-medium text-blue-800">Tips for new players</summary>
        <ul className="mt-1 list-disc pl-6">
          {guide.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}
