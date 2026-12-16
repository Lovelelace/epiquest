"use client";

import { TABLE_EVENTS, type GridPosition, type TablePing } from "@epiquest/schemas";
import { useId, useState, type FormEvent } from "react";
import { describePosition } from "../labels";
import type { SendAction } from "./GmControls";

/** Sends a ping and says how it went. */
export async function sendPing(
  send: SendAction,
  campaignId: string,
  position: GridPosition,
): Promise<string> {
  const ack = await send(TABLE_EVENTS.ping, { campaignId, position });
  return ack.ok ? `You point at ${describePosition(position)}.` : `Not shown: ${ack.error.message}`;
}

/**
 * Pings: Shift+click on the map points at a cell for the whole table; this form does the same
 * with the keyboard (A11Y-05). Each ping is read out to screen readers (A11Y-10).
 */
export function PingPanel({
  campaignId,
  map,
  pings,
  send,
}: {
  campaignId: string;
  map: { columns: number; rows: number };
  pings: readonly TablePing[];
  send: SendAction;
}) {
  const ids = useId();
  const [feedback, setFeedback] = useState("");
  const latest = pings.at(-1);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const position = {
      column: Number(data.get("column")) - 1,
      row: Number(data.get("row")) - 1,
    };
    setFeedback(await sendPing(send, campaignId, position));
  }

  return (
    <div className="text-sm">
      <p className="text-amber-200">Shift+click a cell to point at it for the whole table.</p>
      <div aria-live="polite" className="sr-only">
        {latest === undefined
          ? ""
          : `${latest.author.name} points at ${describePosition(latest.position)}.`}
      </div>
      <details>
        <summary className="cursor-pointer">Point at a cell with the keyboard</summary>
        <form
          aria-labelledby={`${ids}-title`}
          onSubmit={(event) => void onSubmit(event)}
          className="mt-2 flex flex-wrap items-end gap-2"
        >
          <span id={`${ids}-title`} className="sr-only">
            Point at a cell
          </span>
          <label className="flex flex-col gap-1">
            Column
            <input
              name="column"
              type="number"
              min={1}
              max={map.columns}
              defaultValue={1}
              required
              className="w-20 rounded border border-slate-500 px-2 py-1 text-slate-900"
            />
          </label>
          <label className="flex flex-col gap-1">
            Row
            <input
              name="row"
              type="number"
              min={1}
              max={map.rows}
              defaultValue={1}
              required
              className="w-20 rounded border border-slate-500 px-2 py-1 text-slate-900"
            />
          </label>
          <button
            type="submit"
            className="min-h-6 rounded border-2 border-amber-300 px-3 py-1 font-semibold text-amber-200 hover:bg-slate-800"
          >
            Ping
          </button>
        </form>
        <p role="status" className="mt-1 min-h-5">
          {feedback}
        </p>
      </details>
    </div>
  );
}
