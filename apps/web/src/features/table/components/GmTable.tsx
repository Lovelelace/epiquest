"use client";

import { isInteriorWall, wallKey, wallOnSide } from "@epiquest/rules";
import { TABLE_EVENTS, type GridPosition, type TableState } from "@epiquest/schemas";
import { useState } from "react";
import { describeWall } from "../labels";
import type { ConnectionStatus } from "../use-table-connection";
import { ConnectionStatusBadge } from "./ConnectionStatusBadge";
import { GmControls, type SendAction } from "./GmControls";
import { GmDiceRoller } from "./GmDiceRoller";
import { GmTokenTable } from "./GmTokenTable";
import { RollLog } from "./RollLog";
import { TableMap, type CellActivation } from "./TableMap";
import { WallList } from "./WallList";

/** What a click on a map cell does. */
type ClickMode = "fog" | "walls";

const CLICK_MODES: { value: ClickMode; label: string }[] = [
  { value: "fog", label: "Reveals or covers the cell" },
  { value: "walls", label: "Places or removes the wall on the nearest side" },
];

/** GM view: the full table state and access to the player view in a second window. */
export function GmTable({
  state,
  status,
  refusal,
  playersViewHref,
  send,
}: {
  state: TableState | null;
  status: ConnectionStatus;
  refusal: string | null;
  playersViewHref: string;
  send: SendAction;
}) {
  const [clickMode, setClickMode] = useState<ClickMode>("fog");
  const [mapFeedback, setMapFeedback] = useState("");

  function onCellActivate(cell: GridPosition, { isRevealed, side }: CellActivation): void {
    if (state === null) return;
    if (clickMode === "fog") {
      void send(TABLE_EVENTS.setFog, {
        campaignId: state.campaignId,
        cells: [cell],
        isRevealed: !isRevealed,
      });
      return;
    }
    const wall = wallOnSide(cell, side);
    if (!isInteriorWall(wall, state.map)) {
      setMapFeedback("The outer edge of the map is already closed: click near an inner edge.");
      return;
    }
    const isPresent = !state.map.walls.some((existing) => wallKey(existing) === wallKey(wall));
    void send(TABLE_EVENTS.setWalls, {
      campaignId: state.campaignId,
      walls: [wall],
      isPresent,
    }).then((ack) =>
      setMapFeedback(
        ack.ok
          ? `Wall ${isPresent ? "placed" : "removed"} ${describeWall(wall)}.`
          : `Refused: ${ack.error.message}`,
      ),
    );
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">
          {state === null ? "GM view" : `GM view: ${state.map.name}`}
        </h1>
        <ConnectionStatusBadge status={status} refusal={refusal} />
        <p>
          <a
            href={playersViewHref}
            target="epiquest-player-view"
            rel="noopener"
            className="inline-block rounded border-2 border-slate-900 px-3 py-1 font-medium underline"
          >
            Open the player view (new window)
          </a>
        </p>
      </header>

      {state === null ? (
        <p>Loading the table…</p>
      ) : (
        <>
          <section aria-labelledby="gm-map-title" className="space-y-3">
            <h2 id="gm-map-title" className="text-xl font-semibold">
              Map
            </h2>
            <p className="text-sm text-slate-700">
              Hatched cells are in fog for the players; dotted tokens are hidden from them; thick
              lines are walls. From the keyboard, use the &quot;Fog&quot; and &quot;Walls&quot;
              forms in the controls.
            </p>
            <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <legend className="font-medium">A click on the map</legend>
              {CLICK_MODES.map((mode) => (
                <label key={mode.value} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="gm-click-mode"
                    value={mode.value}
                    className="h-6 w-6"
                    checked={clickMode === mode.value}
                    onChange={() => setClickMode(mode.value)}
                  />
                  {mode.label}
                </label>
              ))}
            </fieldset>
            <p role="status" className="min-h-6 text-sm font-medium">
              {mapFeedback}
            </p>
            <TableMap
              map={state.map}
              revealedCells={state.revealedCells}
              tokens={state.tokens.map((token) => ({
                ...token,
                isHiddenFromPlayers: !token.isVisibleToPlayers,
              }))}
              fog="translucent"
              onCellActivate={onCellActivate}
            />
            <GmTokenTable tokens={state.tokens} />
            <WallList walls={state.map.walls} />
          </section>
          <GmControls state={state} send={send} />
          <GmDiceRoller campaignId={state.campaignId} send={send} />
          <section aria-labelledby="gm-rolls-title" className="space-y-3">
            <h2 id="gm-rolls-title" className="text-xl font-semibold">
              Rolls
            </h2>
            <RollLog
              rolls={state.rolls.map((roll) => ({ ...roll, isSecret: roll.visibility === "gm" }))}
            />
          </section>
        </>
      )}
    </main>
  );
}
