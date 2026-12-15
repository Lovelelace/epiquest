"use client";

import type { PlayerTableView } from "@epiquest/schemas";
import type { ConnectionStatus } from "../use-table-connection";
import { ConnectionStatusBadge } from "./ConnectionStatusBadge";
import type { SendAction } from "./GmControls";
import { useMemo } from "react";
import { rollAsPlayer } from "../table-roll";
import { DiceTrayPanel, useDiceTray } from "./DiceTrayPanel";
import { PLAYER_ROLL_NOTE, PlayerDiceRoller } from "./PlayerDiceRoller";
import { PlayerCombatPanel } from "./PlayerCombatPanel";
import { PlayerTokenTable } from "./PlayerTokenTable";
import { RollLog } from "./RollLog";
import { RulesLookup } from "./RulesLookup";
import { TableLayout } from "./TableLayout";
import { TableMap } from "./TableMap";
import { WallList } from "./WallList";

/**
 * Player view. The player can roll dice (public rolls); no other control changes the game. It
 * only shows what the server sent, already filtered by `projectForPlayers`.
 */
export function PlayerTable({
  view,
  status,
  refusal,
  announcements,
  send,
}: {
  view: PlayerTableView | null;
  status: ConnectionStatus;
  refusal: string | null;
  announcements: readonly string[];
  /** Sends the player's rolls to the server. */
  send: SendAction;
}) {
  const tray = useDiceTray();
  const campaignId = view?.campaignId ?? "";
  const roll = useMemo(() => rollAsPlayer(send, campaignId), [send, campaignId]);

  return (
    <TableLayout
      title={view === null ? "Player view" : `Player view: ${view.map.name}`}
      header={
        <>
          <ConnectionStatusBadge status={status} refusal={refusal} />
          <div aria-live="polite" aria-atomic="false" className="sr-only">
            {announcements.map((message, index) => (
              <p key={`${index}-${message}`}>{message}</p>
            ))}
          </div>
        </>
      }
      map={
        view === null ? (
          <p>Loading the table…</p>
        ) : (
          <TableMap
            map={view.map}
            revealedCells={view.revealedCells}
            tokens={view.tokens}
            fog="opaque"
            actingTokenId={view.combat?.currentTokenId ?? null}
            fitsViewport
          />
        )
      }
      overlay={
        view !== null && tray.isOpen ? (
          <DiceTrayPanel roll={roll} note={PLAYER_ROLL_NOTE} onClose={tray.close} />
        ) : null
      }
      tabs={
        view === null
          ? []
          : [
              {
                id: "rolls",
                label: "Rolls",
                content: (
                  <>
                    <PlayerDiceRoller
                      isTrayOpen={tray.isOpen}
                      onToggleTray={tray.toggle}
                      toggleRef={tray.toggleRef}
                    />
                    <section aria-labelledby="player-rolls-title" className="space-y-3">
                      <h2 id="player-rolls-title" className="text-lg font-semibold">
                        Public rolls
                      </h2>
                      <RollLog rolls={view.rolls} />
                    </section>
                  </>
                ),
              },
              {
                id: "combat",
                label: "Combat",
                content: <PlayerCombatPanel view={view} />,
              },
              { id: "rules", label: "Rules", content: <RulesLookup /> },
              {
                id: "tokens",
                label: "Tokens",
                content: (
                  <>
                    <PlayerTokenTable tokens={view.tokens} />
                    <WallList walls={view.map.walls} />
                  </>
                ),
              },
            ]
      }
    />
  );
}
