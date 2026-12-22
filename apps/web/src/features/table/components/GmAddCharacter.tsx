"use client";

import { TABLE_EVENTS, type GridPosition, type TableState } from "@epiquest/schemas";
import { useId, useState } from "react";
import { buttonClasses } from "@/shared/components";
import { DEMO_CAMPAIGN_ID } from "../demo";
import { describePosition } from "../labels";
import { freeCellsNear } from "../placement";
import type { TablePlayer } from "../players";
import type { SendAction } from "./GmControls";

/**
 * Puts the players' characters on the map: those they chose in the lobby. The server reads the
 * sheet (hit points, Armor Class, initiative, attacks) and gives the token to its player.
 */
export function GmAddCharacter({
  state,
  send,
  placeAt,
  players,
}: {
  state: TableState;
  send: SendAction;
  /** Preferred cell: the one chosen with the "Place" map tool. */
  placeAt: GridPosition;
  players: readonly TablePlayer[];
}) {
  const ids = useId();
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const onMap = new Set(state.tokens.map((token) => token.characterId));

  async function add(player: TablePlayer, character: { id: string; name: string }) {
    const [cell] = freeCellsNear(state, placeAt, 1);
    if (cell === undefined) {
      setFeedback("The map has no free cell left.");
      return;
    }
    setBusy(true);
    const ack = await send(TABLE_EVENTS.addCharacter, {
      campaignId: state.campaignId,
      characterId: character.id,
      position: cell,
    });
    setBusy(false);
    setFeedback(
      ack.ok
        ? `${character.name} placed at ${describePosition(cell)}, with the hit points, Armor Class and attacks of its sheet. The token is ${player.name}'s.`
        : `Refused: ${ack.error.message}`,
    );
  }

  return (
    <section aria-labelledby={`${ids}-title`} className="space-y-2">
      <h2 id={`${ids}-title`} className="font-display text-lg font-bold text-parchment-50">
        Players&apos; characters
      </h2>
      <p className="text-sm text-parchment-300">
        {state.campaignId === DEMO_CAMPAIGN_ID
          ? "The demo has its own characters. In your games, the characters your players choose in the lobby are listed here."
          : players.length === 0
            ? "No player has joined the game yet."
            : "Each player chooses their character in the lobby. The token goes next to the cell chosen with the “Place” tool."}
      </p>
      {state.campaignId === DEMO_CAMPAIGN_ID || players.length === 0 ? null : (
        <ul className="space-y-2">
          {players.map((player) => {
            const character = player.character ?? null;
            return (
              <li key={player.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  {character === null
                    ? `${player.name}: no character chosen yet`
                    : `${character.name} (${player.name})`}
                </span>
                {character === null ? null : onMap.has(character.id) ? (
                  <span className="text-sm text-parchment-300">On the map</span>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void add(player, character)}
                    className={buttonClasses("quiet", "sm")}
                  >
                    Add {character.name} to the map
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p role="status" className="min-h-6 font-medium">
        {feedback}
      </p>
    </section>
  );
}
