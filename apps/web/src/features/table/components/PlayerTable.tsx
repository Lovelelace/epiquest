"use client";

import type { PlayerTableView, TablePing } from "@epiquest/schemas";
import type { ConnectionStatus } from "../use-table-connection";
import { AreaList } from "./AreaList";
import { ChatComposer } from "./ChatComposer";
import { ChatLog, type ChatLogMessage } from "./ChatLog";
import { ConnectionStatusBadge } from "./ConnectionStatusBadge";
import type { SendAction } from "./GmControls";
import { useMemo, useState } from "react";
import { nextRuler, type Ruler } from "../ruler";
import { rollAsPlayer } from "../table-roll";
import { DiceTrayPanel, useDiceTray } from "./DiceTrayPanel";
import { PLAYER_ROLL_NOTE, PlayerDiceRoller } from "./PlayerDiceRoller";
import { PlayerCombatPanel } from "./PlayerCombatPanel";
import { PlayerTokenTable } from "./PlayerTokenTable";
import { vitalityOf } from "../labels";
import { PlayerJournalPanel } from "./JournalPanels";
import { PingPanel, sendPing } from "./PingPanel";
import { RulerPanel } from "./RulerPanel";
import { RulesLookup } from "./RulesLookup";
import { TableLayout } from "./TableLayout";
import { TableMap } from "./TableMap";
import { WallList } from "./WallList";

/**
 * Player view. The player can chat, roll dice (public rolls) and measure distances on their own
 * screen;
 * no other control changes the game. It
 * only shows what the server sent, already filtered by `projectForPlayers`.
 */
export function PlayerTable({
  view,
  status,
  refusal,
  announcements,
  send,
  pings = [],
  backgroundUrl = null,
}: {
  view: PlayerTableView | null;
  status: ConnectionStatus;
  refusal: string | null;
  announcements: readonly string[];
  /** Sends the player's rolls to the server. */
  send: SendAction;
  /** Pings of the last few seconds. */
  pings?: readonly TablePing[];
  /** The map's picture, masked by the server outside the revealed cells. */
  backgroundUrl?: string | null;
}) {
  const tray = useDiceTray();
  const [ruler, setRuler] = useState<Ruler>(null);
  // The player's own whispers: the shared player view never carries them (SEC-08).
  const [whispers, setWhispers] = useState<ChatLogMessage[]>([]);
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
          <div className="flex w-full flex-col gap-3">
            <TableMap
              map={view.map}
              backgroundUrl={backgroundUrl}
              revealedCells={view.revealedCells}
              tokens={view.tokens.map((token) => ({
                ...token,
                vitality: vitalityOf(token.health),
              }))}
              fog="opaque"
              actingTokenId={view.combat?.currentTokenId ?? null}
              ruler={ruler}
              areas={view.templates}
              pings={pings}
              fitsViewport
              onCellActivate={(cell, { isShift }) => {
                if (isShift) void sendPing(send, view.campaignId, cell);
                else setRuler((current) => nextRuler(current, cell));
              }}
            />
            <PingPanel campaignId={view.campaignId} map={view.map} pings={pings} send={send} />
            <RulerPanel
              ruler={ruler}
              map={view.map}
              onChange={setRuler}
              hint="To measure a distance, click two cells of the map."
            />
          </div>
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
                id: "chat",
                label: "Chat",
                content: (
                  <>
                    <ChatComposer
                      campaignId={view.campaignId}
                      send={send}
                      onWhisper={(text) =>
                        setWhispers((sent) => [
                          ...sent.slice(-19),
                          {
                            id: `whisper-${Date.now()}-${sent.length}`,
                            author: { id: "me", name: "You" },
                            speaker: null,
                            text,
                            sentAt: new Date().toISOString(),
                            isWhisper: true,
                          },
                        ])
                      }
                    />
                    <PlayerDiceRoller
                      isTrayOpen={tray.isOpen}
                      onToggleTray={tray.toggle}
                      toggleRef={tray.toggleRef}
                    />
                    <section aria-labelledby="player-log-title" className="space-y-3">
                      <h2 id="player-log-title" className="text-lg font-semibold">
                        Messages and rolls
                      </h2>
                      <ChatLog messages={[...view.chat, ...whispers]} rolls={view.rolls} />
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
                id: "journal",
                label: "Journal",
                content: <PlayerJournalPanel handouts={view.handouts} />,
              },
              {
                id: "tokens",
                label: "Tokens",
                content: (
                  <>
                    <PlayerTokenTable tokens={view.tokens} />
                    <AreaList areas={view.templates} map={view.map} tokens={view.tokens} />
                    <WallList walls={view.map.walls} />
                  </>
                ),
              },
            ]
      }
    />
  );
}
