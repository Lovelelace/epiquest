"use client";

import type {
  Character,
  CharacterDraft,
  CreationOptions,
  CreationPreview,
  DraftChoices,
  WizardStep,
} from "@epiquest/schemas";
import Link from "next/link";
import { useEffect, useState } from "react";
import { signInThenBack, signUpThenBack, useAccount } from "@/features/account";
import { ButtonLink } from "@/shared/components";
import { ApiError } from "@/shared/lib/http";
import { createCharacter, getCreationPreview } from "../api";
import { ChoicesReview } from "./ChoicesReview";
import { StatisticsSummary } from "./StatisticsSummary";

interface SummaryStepProps {
  draft: CharacterDraft;
  options: CreationOptions | null;
  update: (choices: Partial<DraftChoices>) => void;
  onCreated: (character: Character) => void;
  goTo: (step: WizardStep) => void;
}

/**
 * Summary: name, optional subclass, review of every choice, statistics and creation.
 * Saving the character needs an account: a visitor signs in, then comes back to the same draft.
 */
export function SummaryStep({ draft, options, update, onCreated, goTo }: SummaryStepProps) {
  const { state: account } = useAccount();
  const [preview, setPreview] = useState<CreationPreview | null>(null);
  const [name, setName] = useState(draft.choices.name ?? "");
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    getCreationPreview(draft.id)
      .then(setPreview)
      .catch(() => setPreview(null));
  }, [draft.id, draft.updatedAt]);

  async function create() {
    setSubmitError(null);
    try {
      onCreated(await createCharacter(draft.id));
    } catch (error) {
      setSubmitError(error instanceof ApiError ? error.message : "Creation failed. Try again.");
      setPreview(await getCreationPreview(draft.id).catch(() => null));
    }
  }

  const draftPath = `/characters/drafts/${draft.id}`;
  const needsSubclass = options !== null && options.subclass.level <= 1;
  const violations = preview?.violations ?? [];
  return (
    <div className="grid gap-6">
      <div>
        <label htmlFor="character-name" className="block font-semibold">
          Character name
        </label>
        <input
          id="character-name"
          value={name}
          maxLength={80}
          autoComplete="off"
          onChange={(event) => setName(event.target.value)}
          onBlur={() => update({ name: name.trim() || null })}
          className="mt-1 w-full max-w-md rounded border border-slate-500 px-2 py-1"
        />
      </div>
      {needsSubclass && (
        <div>
          <label htmlFor="character-subclass" className="block font-semibold">
            Subclass
          </label>
          <select
            id="character-subclass"
            value={draft.choices.subclass ?? ""}
            onChange={(event) => update({ subclass: event.target.value || null })}
            className="mt-1 rounded border border-slate-500 px-2 py-1"
          >
            <option value="">Choose</option>
            {options.subclass.options.map((subclass) => (
              <option key={subclass.slug} value={subclass.slug} lang="en">
                {subclass.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <ChoicesReview draft={draft} options={options} goTo={goTo} />
      {violations.length > 0 && (
        <section aria-labelledby="violations-title" className="rounded border border-red-700 p-3">
          <h3 id="violations-title" className="font-semibold text-red-800">
            To fix before creating the character
          </h3>
          <ul className="list-disc pl-6">
            {violations.map((item) => (
              <li key={`${item.code}-${item.path}`}>{item.message}</li>
            ))}
          </ul>
        </section>
      )}
      {preview?.statistics && <StatisticsSummary statistics={preview.statistics} />}
      <div>
        {account.status === "signed-out" ? (
          <div className="grid justify-items-start gap-3">
            <p>
              Your choices are kept on this page. Sign in to save the character: you come back here
              to finish.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <ButtonLink href={signInThenBack(draftPath)}>Sign in to save</ButtonLink>
              <Link href={signUpThenBack(draftPath)} className="underline">
                Create an account
              </Link>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="rounded bg-blue-800 px-4 py-2 text-white disabled:bg-slate-400"
            disabled={account.status === "loading"}
            onClick={() => void create()}
          >
            Create character
          </button>
        )}
        {submitError && (
          <p role="alert" className="mt-2 text-red-800">
            {submitError}
          </p>
        )}
      </div>
    </div>
  );
}
