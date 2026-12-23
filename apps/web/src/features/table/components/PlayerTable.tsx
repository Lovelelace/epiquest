"use client";

import { cellKey } from "@epiquest/rules";
import {
  TABLE_EVENTS,
  type GridPosition,
  type PlayerTableView,
  type TablePing,
} from "@epiquest/schemas";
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
import { describePosition, vitalityOf } from "../labels";
import { myTokenAt, reachableFrom, walkPermission } from "../movement";
import { PlayerMovePanel } from "./PlayerMovePanel";
import { PlayerJournalPanel } from "./JournalPanels";
import { PingPanel, sendPing } from "./PingPanel";
import { RulerPanel } from "./RulerPanel";
import { RulesLookup } from "./RulesLookup";
import { TableLayout } from "./TableLayout";
import { TableMap } from "./TableMap";
import { WallList } from "./WallList";

/**
 * Player view. The player can chat, roll dice (public rolls), measure distances on their own
 * screen and walk the tokens the GM gave them, when the game allows it; no other control changes
 * the game. It only shows what the server sent, already filtered by `projectForPlayers`.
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
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [moveFeedback, setMoveFeedback] = useState("");
  const selected = view?.tokens.find((token) => token.id === selectedId && token.isMine);
  const reachable =
    view !== null && selected !== undefined && walkPermission(view, selected).ok
      ? reachableFrom(view, selected)
      : undefined;

  function walk(tokenId: string, cell: GridPosition): void {
    if (view === null) return;
    const token = view.tokens.find((candidate) => candidate.id === tokenId);
    if (token === undefined) return;
    const permission = walkPermission(view, token);
    if (!permission.ok) {
      setMoveFeedback(permission.reason);
      return;
    }
    void send(TABLE_EVENTS.moveOwnToken, {
      campaignId: view.campaignId,
      tokenId,
      position: cell,
    }).then((ack) =>
      setMoveFeedback(
        ack.ok
          ? `${token.name} walked to ${describePosition(cell)}.`
          : `${token.name} cannot go there: ${ack.error.message}`,
      ),
    );
  }

  /**
   * A click on one's own token selects it; then a click on a highlighted cell walks it there.
   * Any other click keeps measuring, as before.
   */
  function onCellClick(cell: GridPosition): void {
    if (view === null) return;
    if (selected !== undefined && reachable?.has(cellKey(cell)) === true) {
      walk(selected.id, cell);
      return;
    }
    const mine = view.playersMoveTokens ? myTokenAt(view, cell) : undefined;
    if (mine !== undefined) {
      const isSame = mine.id === selectedId;
      setSelectedId(isSame ? null : mine.id);
      const permission = walkPermission(view, mine);
      setMoveFeedback(
        isSame ? "" : permission.ok ? `${mine.name}: click a highlighted cell.` : permission.reason,
      );
      return;
    }
    setSelectedId(null);
    setRuler((current) => nextRuler(current, cell));
  }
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
              selectedTokenId={selected?.id ?? null}
              reachable={reachable}
              actingTokenId={view.combat?.currentTokenId ?? null}
              ruler={ruler}
              areas={view.templates}
              pings={pings}
              fitsViewport
              onCellActivate={(cell, { isShift }) => {
                if (isShift) void sendPing(send, view.campaignId, cell);
                else onCellClick(cell);
              }}
            />
            <PlayerMovePanel
              view={view}
              selectedId={selected?.id ?? null}
              onSelect={(tokenId) => {
                setSelectedId(tokenId);
                setMoveFeedback("");
              }}
              onWalk={walk}
              feedback={moveFeedback}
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
                      <h2
                        id="player-log-title"
                        className="font-display text-lg font-bold text-parchment-50"
                      >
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
