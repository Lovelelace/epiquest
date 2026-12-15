"use client";

import type { WizardStep } from "@epiquest/schemas";

interface StepListItem {
  id: WizardStep;
  label: string;
  isComplete: boolean;
}

interface StepListProps {
  steps: StepListItem[];
  currentIndex: number;
  /** Index of the last step that can be opened: the steps after it wait for an earlier one. */
  reachableUntil: number;
  onSelect: (step: WizardStep) => void;
}

type StepState = "current" | "done" | "to-do" | "locked";

const STATE_TEXT: Record<StepState, string> = {
  current: "current step",
  done: "done",
  "to-do": "to complete",
  locked: "not available yet",
};

const STATE_STYLE: Record<StepState, string> = {
  current: "border-blue-800 bg-blue-800 text-white",
  done: "border-green-700 bg-white text-slate-900 hover:bg-green-50",
  "to-do": "border-amber-600 bg-white text-slate-900 hover:bg-amber-50",
  locked: "border-dashed border-slate-400 bg-slate-50 text-slate-600",
};

const STATE_MARK: Record<StepState, string> = {
  current: "●",
  done: "✓",
  "to-do": "!",
  locked: "○",
};

/**
 * The wizard's steps. Every step up to the first incomplete one can be opened again with a
 * click or the keyboard; each step says, in text, whether it is done.
 */
export function StepList({ steps, currentIndex, reachableUntil, onSelect }: StepListProps) {
  return (
    <nav aria-label="Creation steps">
      <ol className="flex flex-wrap gap-2">
        {steps.map((step, index) => {
          const state: StepState =
            index === currentIndex
              ? "current"
              : index > reachableUntil
                ? "locked"
                : step.isComplete
                  ? "done"
                  : "to-do";
          const content = (
            <>
              <span aria-hidden="true" className="mr-1">
                {STATE_MARK[state]}
              </span>
              {index + 1}. {step.label}
              <span className="sr-only">, {STATE_TEXT[state]}</span>
            </>
          );
          const style = `inline-flex min-h-11 items-center rounded border-2 px-3 py-1 ${STATE_STYLE[state]}`;
          return (
            <li key={step.id}>
              {state === "current" || state === "locked" ? (
                <span aria-current={state === "current" ? "step" : undefined} className={style}>
                  {content}
                </span>
              ) : (
                <button type="button" className={style} onClick={() => onSelect(step.id)}>
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-sm text-slate-700">
        ✓ done · ! to complete · ○ available once the steps before it are complete
      </p>
    </nav>
  );
}
