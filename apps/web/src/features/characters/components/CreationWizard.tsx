"use client";

import type {
  CharacterDraft,
  CharacterDraftUpdate,
  CreationOptions,
  WizardStep,
} from "@epiquest/schemas";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getCreationOptions, getDraft, rollAbilities, updateDraft } from "../api";
import {
  applyBuild,
  applyPreset,
  type CharacterPreset,
  clearedChoices,
  CREATION_STEPS,
  firstIncompleteStep,
} from "@epiquest/character-guide";
import { QuickStart } from "./QuickStart";
import { StepGuide } from "./StepGuide";
import { StepList } from "./StepList";
import { STEP_FORMS, type StepContext } from "./wizard-steps";

/** The API calls the shared builds need. */
const draftApi = { getCreationOptions, updateDraft };

interface CreationWizardProps {
  draftId: string;
}

/** What the origin allows, reloaded when the species, class or background changes. */
function useOriginOptions(draft: CharacterDraft | null) {
  const [options, setOptions] = useState<CreationOptions | null>(null);
  // Only a draft opened with its origin already chosen waits for the options; later reloads
  // keep the wizard and the previous options on screen.
  const [hasLoaded, setHasLoaded] = useState(false);
  const choices = draft?.choices;
  const origin =
    choices?.species && choices.class && choices.background
      ? `${choices.species}|${choices.class}|${choices.background}`
      : null;
  const draftId = draft?.id;

  useEffect(() => {
    if (!origin || !draftId) {
      setOptions(null);
      // Nothing to wait for: completing the origin later must not hide the wizard.
      if (draftId) setHasLoaded(true);
      return;
    }
    let isCurrent = true;
    getCreationOptions(draftId)
      .then((loaded) => {
        if (isCurrent) setOptions(loaded);
      })
      .catch(() => {
        if (isCurrent) setOptions(null);
      })
      .finally(() => {
        if (isCurrent) setHasLoaded(true);
      });
    return () => {
      isCurrent = false;
    };
  }, [origin, draftId]);

  return { options, isLoading: origin !== null && !hasLoaded };
}

/** Step-by-step creation wizard. Each change is saved to the server-side draft. */
export function CreationWizard({ draftId }: CreationWizardProps) {
  const [draft, setDraft] = useState<CharacterDraft | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isApplying, setIsApplying] = useState(false);
  const [revision, setRevision] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const hasNavigated = useRef(false);
  const router = useRouter();
  const { options, isLoading } = useOriginOptions(draft);

  useEffect(() => {
    getDraft(draftId)
      .then(setDraft)
      .catch(() => setError("This draft could not be found."));
  }, [draftId]);

  const stepIndex = Math.max(
    0,
    CREATION_STEPS.findIndex((step) => step.id === draft?.step),
  );
  const step = CREATION_STEPS[stepIndex];

  useEffect(() => {
    // Focus moves to the step heading after navigating, not on first render.
    if (hasNavigated.current) headingRef.current?.focus();
  }, [stepIndex]);

  async function save(update: CharacterDraftUpdate, message = "Draft saved.") {
    try {
      const saved = await updateDraft(draftId, update);
      const cleared = draft ? clearedChoices(draft, saved) : null;
      setDraft(saved);
      setStatus(cleared ?? message);
      setError(null);
    } catch {
      setError("Saving failed. Your choices are not lost: try again.");
    }
  }

  /** Saves several updates in order: a later one may depend on an earlier one. */
  async function saveAll(updates: CharacterDraftUpdate[], message: string) {
    for (const update of updates) await save(update, message);
    setRevision((current) => current + 1);
  }

  async function choosePreset(preset: CharacterPreset) {
    await fill(
      () => applyPreset(draftApi, draftId, preset),
      `${preset.title} ready: check the choices below, change what you like and give a name.`,
    );
  }

  async function chooseStrongestBuild(species: string) {
    const current = draft?.choices;
    if (!current?.class) return;
    await fill(
      () =>
        applyBuild(draftApi, draftId, {
          species,
          class: current.class ?? "",
          background: current.background ?? "acolyte",
        }),
      "Strongest build applied: check the choices below and give a name.",
    );
  }

  async function fill(run: () => Promise<CharacterDraft>, message: string) {
    setIsApplying(true);
    try {
      hasNavigated.current = true;
      setDraft(await run());
      setRevision((value) => value + 1);
      setStatus(message);
      setError(null);
    } catch {
      setError("The ready-made character could not be applied. Try again.");
    } finally {
      setIsApplying(false);
    }
  }

  function goTo(target: WizardStep) {
    const index = CREATION_STEPS.findIndex((item) => item.id === target);
    const label = CREATION_STEPS[index]?.label ?? target;
    hasNavigated.current = true;
    void save({ step: target }, `Step ${index + 1} of ${CREATION_STEPS.length}: ${label}.`);
  }

  if (error && !draft) return <p role="alert">{error}</p>;
  if (!draft || !step || isLoading) return <p>Loading draft…</p>;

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
    goTo,
    options,
    revision,
  };
  const previous = CREATION_STEPS[stepIndex - 1];
  const next = CREATION_STEPS[stepIndex + 1];
  const missing = step.missing(draft, options);
  const firstIncomplete = firstIncompleteStep(draft, options);
  // An earlier step can become incomplete again, for example after a class change.
  const earlierIncomplete =
    firstIncomplete !== null && firstIncomplete < stepIndex
      ? CREATION_STEPS[firstIncomplete]
      : null;
  const canContinue = missing === null && earlierIncomplete === null;
  const position = `${stepIndex + 1} of ${CREATION_STEPS.length}`;

  return (
    <div className="grid gap-6">
      <StepList
        steps={CREATION_STEPS.map((item) => ({
          id: item.id,
          label: item.label,
          isComplete: item.missing(draft, options) === null,
        }))}
        currentIndex={stepIndex}
        reachableUntil={firstIncomplete ?? CREATION_STEPS.length - 1}
        onSelect={goTo}
      />

      {earlierIncomplete && (
        <div className="rounded border-l-4 border-amber-600 bg-amber-50 p-3 text-slate-900">
          <p>
            <strong>{earlierIncomplete.label}</strong> needs your attention:{" "}
            {earlierIncomplete.missing(draft, options)}
          </p>
          <button
            type="button"
            className="mt-2 rounded border border-slate-700 bg-white px-3 py-1"
            onClick={() => goTo(earlierIncomplete.id)}
          >
            Go to {earlierIncomplete.label}
          </button>
        </div>
      )}

      <section aria-labelledby="wizard-step-title" className="grid gap-4">
        <h2 id="wizard-step-title" ref={headingRef} tabIndex={-1} className="text-2xl font-bold">
          Step {position}: {step.label}
        </h2>
        {step.id === "species" &&
          draft.choices.species === null &&
          draft.choices.class === null && (
            <QuickStart onChoose={(preset) => void choosePreset(preset)} isApplying={isApplying} />
          )}
        <StepGuide
          step={step.id}
          draft={draft}
          options={options}
          apply={(updates, message) => void saveAll(updates, message)}
          applyBuild={(species) => void chooseStrongestBuild(species)}
        />
        {STEP_FORMS[step.id](context)}
      </section>

      <div className="flex flex-wrap gap-3">
        {previous && (
          <button
            type="button"
            className="rounded border border-slate-500 px-4 py-2"
            onClick={() => goTo(previous.id)}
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
            onClick={() => goTo(next.id)}
          >
            Next: {next.label}
          </button>
        )}
      </div>
      {!canContinue && next && (
        <p id="wizard-blocked" className="text-slate-700">
          {missing ?? `Complete the ${earlierIncomplete?.label} step first.`}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <p role="status" className="text-sm text-slate-700">
        {status}
      </p>
    </div>
  );
}
