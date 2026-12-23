"use client";

import { adviceFor } from "@epiquest/character-guide";
import type {
  CharacterDraft,
  CharacterDraftUpdate,
  CreationOptions,
  WizardStep,
} from "@epiquest/schemas";

interface BuildAdviceProps {
  step: WizardStep;
  draft: CharacterDraft;
  options: CreationOptions | null;
  apply: (updates: CharacterDraftUpdate[], message: string) => void;
  applyBuild: (species: string) => void;
}

/**
 * The strongest choice for the step ("meta"), with the reason for each pick and a button that
 * applies it. Choices stay visible and editable below.
 */
export function BuildAdvice({ step, draft, options, apply, applyBuild }: BuildAdviceProps) {
  const advice = adviceFor(step, draft, options);
  if (!advice) return null;
  return (
    <div className="grid gap-2 border-t border-slate-300 pt-2">
      <h4 className="font-semibold">Strongest choice</h4>
      <p>{advice.headline}</p>
      <ul className="list-disc pl-6">
        {advice.reasons.map((item) => (
          <li key={item.pick}>
            <strong lang={item.lang}>{item.pick}</strong>: {item.reason}
          </li>
        ))}
      </ul>
      {(advice.action || advice.build) && (
        <div className="flex flex-wrap gap-2">
          {advice.action && (
            <button
              type="button"
              className="rounded border border-blue-800 bg-white px-3 py-1 text-blue-800 hover:bg-blue-50"
              onClick={() =>
                advice.action &&
                apply(advice.action.updates, "Strongest choice applied: check the choices below.")
              }
            >
              {advice.action.label}
            </button>
          )}
          {advice.build && (
            <button
              type="button"
              className="rounded bg-blue-800 px-3 py-1 text-white hover:bg-blue-900"
              onClick={() => advice.build && applyBuild(advice.build.species)}
            >
              {advice.build.label}
            </button>
          )}
        </div>
      )}
      <p className="text-sm text-slate-700">
        Community consensus for levels 1 to 5 with the SRD options: every class and species is
        playable, pick what you enjoy.
      </p>
    </div>
  );
}
