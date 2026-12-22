"use client";

import {
  HANDOUT_MAX_LENGTH,
  TABLE_EVENTS,
  type PlayerHandout,
  type TableHandout,
} from "@epiquest/schemas";
import { useId, useState, type FormEvent } from "react";
import type { SendAction } from "./GmControls";
import { buttonClasses, controlClasses } from "@/shared/components";

const BUTTON = buttonClasses("quiet", "sm");
const PRIMARY = buttonClasses("primary", "sm");

interface Draft {
  id?: string | undefined;
  title: string;
  body: string;
  isShared: boolean;
}

const EMPTY: Draft = { title: "", body: "", isShared: false };

/**
 * The GM's journal: notes, letters, descriptions. An entry stays with the GM until "Shared with
 * the players" is checked; unchecking it takes it back from their screens.
 */
export function GmJournalPanel({
  campaignId,
  handouts,
  send,
}: {
  campaignId: string;
  handouts: readonly TableHandout[];
  send: SendAction;
}) {
  const ids = useId();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [feedback, setFeedback] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  async function save(changes: Partial<Draft> = {}): Promise<void> {
    const handout = { ...draft, ...changes, title: (changes.title ?? draft.title).trim() };
    if (handout.title === "") {
      setFeedback("Give the entry a title.");
      return;
    }
    const ack = await send(TABLE_EVENTS.saveHandout, { campaignId, handout });
    if (!ack.ok) {
      setFeedback(`Not saved: ${ack.error.message}`);
      return;
    }
    setDraft({ ...handout, id: ack.handoutId ?? handout.id });
    setFeedback(
      `"${handout.title}" saved${handout.isShared ? ", shared with the players" : ", for you only"}.`,
    );
  }

  async function share(handout: TableHandout, isShared: boolean): Promise<void> {
    const ack = await send(TABLE_EVENTS.saveHandout, {
      campaignId,
      handout: { ...handout, isShared },
    });
    if (draft.id === handout.id) setDraft({ ...draft, isShared });
    setFeedback(
      ack.ok
        ? `"${handout.title}" ${isShared ? "shared with the players" : "taken back from the players"}.`
        : `Refused: ${ack.error.message}`,
    );
  }

  async function remove(): Promise<void> {
    if (draft.id === undefined) return;
    const ack = await send(TABLE_EVENTS.removeHandout, { campaignId, handoutId: draft.id });
    setConfirmingDelete(false);
    if (!ack.ok) {
      setFeedback(`Refused: ${ack.error.message}`);
      return;
    }
    setFeedback(`"${draft.title}" deleted.`);
    setDraft(EMPTY);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void save();
  }

  return (
    <section aria-labelledby={`${ids}-title`} className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 id={`${ids}-title`} className="font-display text-lg font-bold text-parchment-50">
          Journal
        </h2>
        <button
          type="button"
          className={BUTTON}
          onClick={() => {
            setDraft(EMPTY);
            setConfirmingDelete(false);
            setFeedback("New entry: write it, then save.");
          }}
        >
          New entry
        </button>
      </div>

      {handouts.length === 0 ? (
        <p>No entries yet. Write the party&apos;s clues, letters and places here.</p>
      ) : (
        <ul className="space-y-2">
          {handouts.map((handout) => (
            <li
              key={handout.id}
              className={`flex flex-wrap items-center justify-between gap-2 rounded border px-3 py-2 ${
                draft.id === handout.id ? "border-gold-400 bg-tavern-750" : "border-tavern-700"
              }`}
            >
              <span>
                <span className="font-semibold">{handout.title}</span>{" "}
                <span className="text-sm text-parchment-300">
                  ({handout.isShared ? "shared" : "GM only"})
                </span>
              </span>
              <span className="flex gap-2">
                <button
                  type="button"
                  className={BUTTON}
                  onClick={() => {
                    setDraft(handout);
                    setConfirmingDelete(false);
                  }}
                >
                  Edit <span className="sr-only">{handout.title}</span>
                </button>
                <button
                  type="button"
                  className={BUTTON}
                  onClick={() => void share(handout, !handout.isShared)}
                >
                  {handout.isShared ? "Take back" : "Share"}{" "}
                  <span className="sr-only">{handout.title}</span>
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <form
        onSubmit={onSubmit}
        aria-labelledby={`${ids}-editor`}
        className="space-y-2 rounded border-2 border-tavern-700 p-3"
      >
        <h3 id={`${ids}-editor`} className="font-display font-semibold text-gold-300">
          {draft.id === undefined ? "New entry" : `Editing "${draft.title}"`}
        </h3>
        <label className="flex flex-col gap-1">
          Title
          <input
            value={draft.title}
            maxLength={80}
            onChange={(event) => setDraft({ ...draft, title: event.target.value })}
            className={controlClasses}
          />
        </label>
        <label className="flex flex-col gap-1">
          Text
          <textarea
            value={draft.body}
            maxLength={HANDOUT_MAX_LENGTH}
            rows={8}
            onChange={(event) => setDraft({ ...draft, body: event.target.value })}
            className={controlClasses}
          />
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="h-5 w-5 accent-gold-400"
            checked={draft.isShared}
            onChange={(event) => setDraft({ ...draft, isShared: event.target.checked })}
          />
          Shared with the players
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={PRIMARY}>
            Save
          </button>
          {draft.id === undefined ? null : confirmingDelete ? (
            <>
              <button type="button" className={BUTTON} onClick={() => void remove()}>
                Yes, delete &quot;{draft.title}&quot;
              </button>
              <button type="button" className={BUTTON} onClick={() => setConfirmingDelete(false)}>
                Keep it
              </button>
            </>
          ) : (
            <button type="button" className={BUTTON} onClick={() => setConfirmingDelete(true)}>
              Delete
            </button>
          )}
        </div>
      </form>
      <p role="status" className="min-h-5 font-medium">
        {feedback}
      </p>
    </section>
  );
}

/** The entries the GM shared, for the players to read. */
export function PlayerJournalPanel({ handouts }: { handouts: readonly PlayerHandout[] }) {
  return (
    <section aria-labelledby="player-journal-title" className="space-y-3">
      <h2 id="player-journal-title" className="font-display text-lg font-bold text-parchment-50">
        Journal
      </h2>
      {handouts.length === 0 ? (
        <p>The GM has not shared anything yet.</p>
      ) : (
        handouts.map((handout) => (
          <article
            key={handout.id}
            aria-labelledby={`handout-${handout.id}`}
            className="rounded border border-gold-700 bg-tavern-800 p-3"
          >
            <h3
              id={`handout-${handout.id}`}
              className="mb-1 font-display font-semibold text-gold-300"
            >
              {handout.title}
            </h3>
            <p className="whitespace-pre-wrap">{handout.body}</p>
          </article>
        ))
      )}
    </section>
  );
}
