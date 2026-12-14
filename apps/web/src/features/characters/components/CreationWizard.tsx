"use client";

import type { CharacterDraft, CharacterDraftUpdate, WizardStep } from "@epiquest/schemas";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getDraft, rollAbilities, updateDraft } from "../api";
import { WIZARD_STEPS, type StepContext } from "./wizard-steps";

interface CreationWizardProps {
  draftId: string;
}

/** Step-by-step creation wizard. Each change is saved to the server-side draft. */
export function CreationWizard({ draftId }: CreationWizardProps) {
  const [draft, setDraft] = useState<CharacterDraft | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const hasNavigated = useRef(false);
  const router = useRouter();

  useEffect(() => {
    getDraft(draftId)
      .then(setDraft)
      .catch(() => setError("This draft could not be found."));
  }, [draftId]);

  const stepIndex = Math.max(
    0,
    WIZARD_STEPS.findIndex((step) => step.id === draft?.step),
  );
  const step = WIZARD_STEPS[stepIndex];

  useEffect(() => {
    // Focus moves to the step heading after navigating, not on first render.
    if (hasNavigated.current) headingRef.current?.focus();
  }, [stepIndex]);

  async function save(update: CharacterDraftUpdate, message = "Draft saved.") {
    try {
      setDraft(await updateDraft(draftId, update));
      setStatus(message);
      setError(null);
    } catch {
      setError("Saving failed. Your choices are not lost: try again.");
    }
  }

  function goTo(target: WizardStep, label: string) {
    hasNavigated.current = true;
    void save({ step: target }, `Step ${label}.`);
  }

  if (error && !draft) return <p role="alert">{error}</p>;
  if (!draft || !step) return <p>Loading draft…</p>;

  const context: StepContext = {
    draft,
    update: (choices) => void save({ choices }),
    rollAbilities: () => {
      rollAbilities(draftId)
        .then((rolled) => {
          setDraft(rolled);
          setStatus("Dice rolled: the six values are ready to be assigned.");
        })
        .catch(() => setError("The roll failed. Try again."));
    },
    onCreated: (character) => router.push(`/characters/${character.id}`),
  };
  const previous = WIZARD_STEPS[stepIndex - 1];
  const next = WIZARD_STEPS[stepIndex + 1];
  const canContinue = step.isComplete(draft);
  const position = `${stepIndex + 1} of ${WIZARD_STEPS.length}`;

  return (
    <div className="grid gap-6">
      <nav aria-label="Creation steps">
        <ol className="flex flex-wrap gap-2">
          {WIZARD_STEPS.map((item, index) => (
            <li key={item.id}>
              <span
                aria-current={index === stepIndex ? "step" : undefined}
                className={
                  index === stepIndex
                    ? "rounded bg-blue-800 px-2 py-1 font-semibold text-white"
                    : "rounded px-2 py-1 text-slate-700"
                }
              >
                {index + 1}. {item.label}
              </span>
            </li>
          ))}
        </ol>
      </nav>

      <section aria-labelledby="wizard-step-title" className="grid gap-4">
        <h2 id="wizard-step-title" ref={headingRef} tabIndex={-1} className="text-2xl font-bold">
          Step {position}: {step.label}
        </h2>
        {step.render(context)}
      </section>

      <div className="flex gap-3">
        {previous && (
          <button
            type="button"
            className="rounded border border-slate-500 px-4 py-2"
            onClick={() =>
              goTo(previous.id, `${stepIndex} of ${WIZARD_STEPS.length}: ${previous.label}`)
            }
          >
            Previous: {previous.label}
          </button>
        )}
        {next && (
          <button
            type="button"
            className="rounded bg-blue-800 px-4 py-2 text-white disabled:bg-slate-400"
            disabled={!canContinue}
            aria-describedby={canContinue ? undefined : "wizard-blocked"}
            onClick={() =>
              goTo(next.id, `${stepIndex + 2} of ${WIZARD_STEPS.length}: ${next.label}`)
            }
          >
            Next: {next.label}
          </button>
        )}
      </div>
      {!canContinue && (
        <p id="wizard-blocked" className="text-slate-700">
          {step.blockedMessage}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <p role="status" className="sr-only">
        {status}
      </p>
    </div>
  );
}
