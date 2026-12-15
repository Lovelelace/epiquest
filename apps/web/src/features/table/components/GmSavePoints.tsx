"use client";

import { TABLE_EVENTS, type TableSnapshotSummary } from "@epiquest/schemas";
import { useCallback, useId, useState, type FormEvent } from "react";
import type { SendAction } from "./GmControls";

const BUTTON =
  "min-h-6 rounded border-2 border-slate-900 bg-white px-3 py-1 text-sm font-medium hover:bg-slate-100";

const DATE = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });

/**
 * Save points: the GM saves the whole table under a name ("End of session 3") and can bring the
 * table back to it later, for everyone. Restoring asks for confirmation.
 */
export function GmSavePoints({ campaignId, send }: { campaignId: string; send: SendAction }) {
  const ids = useId();
  const [snapshots, setSnapshots] = useState<readonly TableSnapshotSummary[] | null>(null);
  const [name, setName] = useState("");
  const [confirming, setConfirming] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");

  const refresh = useCallback(async () => {
    const ack = await send(TABLE_EVENTS.listSnapshots, { campaignId });
    if (ack.ok) setSnapshots(ack.snapshots ?? []);
    else setFeedback(`Save points unavailable: ${ack.error.message}`);
  }, [send, campaignId]);

  async function onSave(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const label = name.trim();
    if (label === "") {
      setFeedback("Name the save point, such as “End of session 3”.");
      return;
    }
    const ack = await send(TABLE_EVENTS.saveSnapshot, { campaignId, name: label });
    if (!ack.ok) {
      setFeedback(`Not saved: ${ack.error.message}`);
      return;
    }
    setName("");
    setFeedback(`Table saved as “${label}”.`);
    await refresh();
  }

  async function restore(snapshot: TableSnapshotSummary): Promise<void> {
    setConfirming(null);
    const ack = await send(TABLE_EVENTS.restoreSnapshot, { campaignId, snapshotId: snapshot.id });
    setFeedback(
      ack.ok
        ? `Table back to “${snapshot.name}” for everyone.`
        : `Not restored: ${ack.error.message}`,
    );
  }

  async function remove(snapshot: TableSnapshotSummary): Promise<void> {
    const ack = await send(TABLE_EVENTS.deleteSnapshot, { campaignId, snapshotId: snapshot.id });
    setFeedback(ack.ok ? `“${snapshot.name}” deleted.` : `Not deleted: ${ack.error.message}`);
    await refresh();
  }

  return (
    <details
      className="space-y-3 rounded border-2 border-slate-300 p-3"
      // The list is read from the database when the GM opens the section.
      onToggle={(event) => {
        if (event.currentTarget.open && snapshots === null) void refresh();
      }}
    >
      <summary className="cursor-pointer">
        <h2 id={`${ids}-title`} className="inline text-lg font-semibold">
          Save points
        </h2>
      </summary>
      <p className="text-sm text-slate-700">
        The table is saved on its own after every change. A save point keeps a copy you can come
        back to: before a fight, at the end of a session.
      </p>
      <form onSubmit={(event) => void onSave(event)} className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-48 flex-1 flex-col gap-1">
          Name of the save point
          <input
            value={name}
            maxLength={80}
            onChange={(event) => setName(event.target.value)}
            className="rounded border border-slate-500 px-2 py-1"
          />
        </label>
        <button
          type="submit"
          className="min-h-6 rounded border-2 border-slate-900 bg-slate-900 px-3 py-1 font-semibold text-white hover:bg-slate-700"
        >
          Save the table
        </button>
      </form>
      <p role="status" className="min-h-5 font-medium">
        {feedback}
      </p>
      {snapshots === null ? (
        <p>Loading the save points…</p>
      ) : snapshots.length === 0 ? (
        <p>No save points yet.</p>
      ) : (
        <ul className="space-y-2">
          {snapshots.map((snapshot) => (
            <li key={snapshot.id} className="rounded border border-slate-300 p-2">
              <p>
                <span className="font-semibold">{snapshot.name}</span>{" "}
                <time dateTime={snapshot.createdAt} className="text-sm text-slate-700">
                  {DATE.format(new Date(snapshot.createdAt))}
                </time>
              </p>
              <div className="mt-1 flex flex-wrap gap-2">
                {confirming === snapshot.id ? (
                  <>
                    <button type="button" className={BUTTON} onClick={() => void restore(snapshot)}>
                      Yes, go back to “{snapshot.name}”
                    </button>
                    <button type="button" className={BUTTON} onClick={() => setConfirming(null)}>
                      Cancel
                    </button>
                    <p className="w-full text-sm text-slate-700">
                      Everything since then (moves, combat, chat) is replaced for everyone. Save the
                      table first to keep it.
                    </p>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className={BUTTON}
                      onClick={() => setConfirming(snapshot.id)}
                    >
                      Restore <span className="sr-only">{snapshot.name}</span>
                    </button>
                    <button type="button" className={BUTTON} onClick={() => void remove(snapshot)}>
                      Delete <span className="sr-only">{snapshot.name}</span>
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
