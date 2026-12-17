import { TABLE_EVENTS, type MapSummary, type TableState } from "@epiquest/schemas";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import type { SendAction } from "./GmControls";

const BUTTON =
  "min-h-6 rounded border-2 border-slate-900 bg-white px-3 py-1 font-medium hover:bg-slate-100";

/**
 * Places a map of the library on the table. It replaces the current map, so the GM confirms: the
 * fog starts over and the tokens outside the new map leave the table.
 */
export function GmMapPicker({
  state,
  send,
  listMaps,
  libraryHref,
}: {
  state: TableState;
  send: SendAction;
  listMaps: () => Promise<MapSummary[]>;
  libraryHref: string;
}) {
  const ids = useId();
  const [maps, setMaps] = useState<MapSummary[] | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    let isCancelled = false;
    listMaps()
      .then((found) => {
        if (isCancelled) return;
        setMaps(found);
        setSelectedId((current) => (current === "" ? (found[0]?.id ?? "") : current));
      })
      .catch(() => {
        if (!isCancelled) setFeedback("The maps of the library could not be loaded.");
      });
    return () => {
      isCancelled = true;
    };
  }, [listMaps]);

  async function place(): Promise<void> {
    const map = maps?.find((candidate) => candidate.id === selectedId);
    if (map === undefined) return;
    const message = `Place "${map.name}" on the table? The fog starts over and tokens outside its ${map.columns} × ${map.rows} squares leave the table.`;
    if (!window.confirm(message)) return;
    const ack = await send(TABLE_EVENTS.loadMap, { campaignId: state.campaignId, mapId: map.id });
    setFeedback(ack.ok ? `"${map.name}" is on the table.` : `Refused: ${ack.error.message}`);
  }

  return (
    <section aria-labelledby={`${ids}-title`} className="space-y-2">
      <h3 id={`${ids}-title`} className="font-semibold">
        Place a map from the library
      </h3>
      {maps === null ? (
        <p className="text-sm">Loading the maps…</p>
      ) : maps.length === 0 ? (
        <p className="text-sm">
          No map in the library yet.{" "}
          <Link href={libraryHref} className="text-blue-800 underline">
            Draw one
          </Link>
          .
        </p>
      ) : (
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1">
            Map
            <select
              value={selectedId}
              onChange={(event) => setSelectedId(event.target.value)}
              className="rounded border border-slate-500 px-2 py-1"
            >
              {maps.map((map) => (
                <option key={map.id} value={map.id}>
                  {map.name} ({map.columns} × {map.rows})
                </option>
              ))}
            </select>
          </label>
          <button type="button" className={BUTTON} onClick={() => void place()}>
            Place it on the table
          </button>
          <Link href={libraryHref} className="text-sm text-blue-800 underline">
            Open the library
          </Link>
        </div>
      )}
      <p role="status" className="min-h-6 font-medium">
        {feedback}
      </p>
    </section>
  );
}
