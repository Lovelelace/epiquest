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

/** Ce que fait un clic sur une case de la carte. */
type ClickMode = "fog" | "walls";

const CLICK_MODES: { value: ClickMode; label: string }[] = [
  { value: "fog", label: "Révèle ou recouvre la case" },
  { value: "walls", label: "Pose ou retire le mur du côté le plus proche" },
];

/** Vue MJ : l'état complet de la table et l'accès à la vue joueurs en seconde fenêtre. */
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
      setMapFeedback("Le pourtour de la carte est déjà fermé : cliquez près d'un bord intérieur.");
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
          ? `Mur ${isPresent ? "posé" : "retiré"} ${describeWall(wall)}.`
          : `Refusé : ${ack.error.message}`,
      ),
    );
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">
          {state === null ? "Vue MJ" : `Vue MJ : ${state.map.name}`}
        </h1>
        <ConnectionStatusBadge status={status} refusal={refusal} />
        <p>
          <a
            href={playersViewHref}
            target="epiquest-vue-joueurs"
            rel="noopener"
            className="inline-block rounded border-2 border-slate-900 px-3 py-1 font-medium underline"
          >
            Ouvrir la vue joueurs (nouvelle fenêtre)
          </a>
        </p>
      </header>

      {state === null ? (
        <p>Chargement de la table…</p>
      ) : (
        <>
          <section aria-labelledby="gm-map-title" className="space-y-3">
            <h2 id="gm-map-title" className="text-xl font-semibold">
              Carte
            </h2>
            <p className="text-sm text-slate-700">
              Les cases hachurées sont dans le brouillard pour les joueurs ; les jetons en
              pointillés leur sont cachés ; les traits épais sont des murs. Au clavier, utilisez les
              formulaires « Brouillard » et « Murs » des commandes.
            </p>
            <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <legend className="font-medium">Un clic sur la carte</legend>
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
              Jets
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
