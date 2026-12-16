"use client";

import { TABLE_EVENTS, type GridPosition, type TableState } from "@epiquest/schemas";
import { useId, useState, type FormEvent } from "react";
import { describePosition } from "../labels";
import { freeCellsNear } from "../placement";
import type { SendAction } from "./GmControls";

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** The character id in a sheet link (`…/characters/<id>`) or a bare id; `null` if none. */
export function characterIdFrom(text: string): string | null {
  return UUID.exec(text)?.[0].toLowerCase() ?? null;
}

/**
 * Puts a player's character on the map: the GM pastes the link to its sheet. The server reads the
 * sheet (hit points, Armor Class, initiative, attacks), so the token matches the character.
 */
export function GmAddCharacter({
  state,
  send,
  placeAt,
}: {
  state: TableState;
  send: SendAction;
  /** Preferred cell: the one chosen with the "Place" map tool. */
  placeAt: GridPosition;
}) {
  const ids = useId();
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const form = event.currentTarget;
    const characterId = characterIdFrom(String(new FormData(form).get("sheet") ?? ""));
    if (characterId === null) {
      setFeedback("Paste the link to a character sheet, such as …/characters/1b2c…");
      return;
    }
    const [cell] = freeCellsNear(state, placeAt, 1);
    if (cell === undefined) {
      setFeedback("The map has no free cell left.");
      return;
    }
    setBusy(true);
    const ack = await send(TABLE_EVENTS.addCharacter, {
      campaignId: state.campaignId,
      characterId,
      position: cell,
    });
    setBusy(false);
    if (!ack.ok) {
      setFeedback(`Refused: ${ack.error.message}`);
      return;
    }
    form.reset();
    setFeedback(
      `Character placed at ${describePosition(cell)}, with the hit points, Armor Class and attacks of its sheet.`,
    );
  }

  return (
    <section aria-labelledby={`${ids}-title`} className="space-y-2">
      <h2 id={`${ids}-title`} className="text-lg font-semibold">
        Add a character
      </h2>
      <form onSubmit={(event) => void onSubmit(event)} className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-64 flex-1 flex-col gap-1">
          Link to the character sheet
          <input
            name="sheet"
            required
            className="rounded border border-slate-500 px-2 py-1"
            placeholder="https://…/characters/…"
            aria-describedby={`${ids}-hint`}
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="min-h-6 rounded border-2 border-slate-900 bg-white px-3 py-1 font-medium hover:bg-slate-100 disabled:opacity-50"
        >
          {busy ? "Adding…" : "Add to the map"}
        </button>
      </form>
      <p id={`${ids}-hint`} className="text-sm text-slate-700">
        Players copy the address of their sheet page. The token goes next to the cell chosen with
        the &quot;Place&quot; tool.
      </p>
      <p role="status" className="min-h-6 font-medium">
        {feedback}
      </p>
    </section>
  );
}
