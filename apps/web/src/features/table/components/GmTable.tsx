"use client";

import { isInteriorWall, wallKey, wallOnSide } from "@epiquest/rules";
import {
  TABLE_EVENTS,
  type GridPosition,
  type MapSummary,
  type TableRollVisibility,
  type TableState,
  type TablePing,
  type Wall,
  type WallEdge,
} from "@epiquest/schemas";
import { useMemo, useState } from "react";
import { describePosition, describeWall, vitalityOf, wallKind } from "../labels";
import { nextRuler, type Ruler } from "../ruler";
import { rollAtTable } from "../table-roll";
import type { ConnectionStatus } from "../use-table-connection";
import { ConnectionStatusBadge } from "./ConnectionStatusBadge";
import { ChatComposer } from "./ChatComposer";
import { ChatLog } from "./ChatLog";
import { describeArea } from "../areas";
import { GmAddCharacter } from "./GmAddCharacter";
import { aimAreaDraft, GmAreaPanel, initialAreaDraft, type AreaDraft } from "./GmAreaPanel";
import { GmAttackPanel } from "./GmAttackPanel";
import { GmBestiaryPanel } from "./GmBestiaryPanel";
import { GmSavePanel } from "./GmSavePanel";
import { GmSavePoints } from "./GmSavePoints";
import { GmJournalPanel } from "./JournalPanels";
import { GmCombatPanel } from "./GmCombatPanel";
import { GmMapControls, GmTokenControls, type SendAction } from "./GmControls";
import { GmMapPicker } from "./GmMapPicker";
import { DiceTrayPanel, useDiceTray } from "./DiceTrayPanel";
import { GmDiceRoller, VISIBILITY_NOTES } from "./GmDiceRoller";
import { GmTokenTable } from "./GmTokenTable";
import { PingPanel, sendPing } from "./PingPanel";
import { RulerPanel } from "./RulerPanel";
import { RulesLookup } from "./RulesLookup";
import { TableLayout } from "./TableLayout";
import { TableMap, type CellActivation } from "./TableMap";
import { WallList } from "./WallList";
import { TokenCreateDialog } from "./TokenCreateDialog";
import type { TablePlayer } from "../players";
import { buttonClasses } from "@/shared/components";

/** What a click on a map cell does. */
type ClickMode = "fog" | "walls" | "doors" | "token" | "place" | "measure" | "area";

const CLICK_MODES: { value: ClickMode; label: string; symbol: string; description: string }[] = [
  { value: "fog", label: "Fog", symbol: "▒", description: "A click reveals or covers the cell" },
  {
    value: "walls",
    label: "Walls",
    symbol: "▌",
    description: "A click places or removes the wall on the nearest side",
  },
  {
    value: "doors",
    label: "Doors",
    symbol: "🚪",
    description: "A click places a closed door on the nearest side, or opens or closes it",
  },
  {
    value: "token",
    label: "Token",
    symbol: "◉",
    description: "A click opens the form to add a token of your own on that cell",
  },
  {
    value: "place",
    label: "Place",
    symbol: "✚",
    description: "A click chooses where the Bestiary tab places the monsters",
  },
  {
    value: "measure",
    label: "Measure",
    symbol: "📏",
    description: "Click a start cell, then an end cell, to measure the distance",
  },
  {
    value: "area",
    label: "Area",
    symbol: "◎",
    description:
      "Click the center of a sphere, or the start of a cone, cube or line and then where it points",
  },
];

export interface TableMapLibrary {
  list: () => Promise<MapSummary[]>;
  imageUrl: (imageId: string) => string;
  href: string;
}

/** GM view: the full table state and access to the player view in a second window. */
export function GmTable({
  state,
  status,
  refusal,
  playersViewHref,
  send,
  pings = [],
  players = [],
  library,
}: {
  state: TableState | null;
  status: ConnectionStatus;
  refusal: string | null;
  playersViewHref: string;
  send: SendAction;
  /** The game's players, to whom the GM gives tokens. */
  players?: readonly TablePlayer[];
  /** Pings of the last few seconds. */
  pings?: readonly TablePing[];
  /** The campaign's map library: maps to place, and the URL of the map's picture. */
  library?: TableMapLibrary;
}) {
  const [clickMode, setClickMode] = useState<ClickMode>("fog");
  const [mapFeedback, setMapFeedback] = useState("");
  const [placeAt, setPlaceAt] = useState<GridPosition | null>(null);
  /** Cell of the token being added, while its form is open. */
  const [newTokenAt, setNewTokenAt] = useState<GridPosition | null>(null);
  const [ruler, setRuler] = useState<Ruler>(null);
  const [areaDraft, setAreaDraft] = useState<AreaDraft | null>(null);
  const draft = areaDraft ?? (state === null ? null : initialAreaDraft(state.map));
  const [visibility, setVisibility] = useState<TableRollVisibility>("public");
  const tray = useDiceTray();
  const campaignId = state?.campaignId ?? "";
  const roll = useMemo(
    () => rollAtTable(send, campaignId, visibility),
    [send, campaignId, visibility],
  );

  function onCellActivate(cell: GridPosition, { isRevealed, side, isShift }: CellActivation): void {
    if (state === null) return;
    if (isShift) {
      void sendPing(send, state.campaignId, cell).then(setMapFeedback);
      return;
    }
    if (clickMode === "measure") {
      setRuler((current) => nextRuler(current, cell));
      return;
    }
    if (clickMode === "area" && draft !== null) {
      const next = aimAreaDraft(draft, cell);
      setAreaDraft(next);
      setMapFeedback(
        next.step === "toward"
          ? `Area starts from ${describePosition(cell)}: click the cell it points at.`
          : `Area ready: ${describeArea(next)}. Draw it from the Combat tab.`,
      );
      return;
    }
    if (clickMode === "token") {
      setNewTokenAt(cell);
      return;
    }
    if (clickMode === "place") {
      setPlaceAt(cell);
      setMapFeedback(`Monsters will be placed from ${describePosition(cell)}.`);
      return;
    }
    if (clickMode === "fog") {
      void send(TABLE_EVENTS.setFog, {
        campaignId: state.campaignId,
        cells: [cell],
        isRevealed: !isRevealed,
      });
      return;
    }
    const edge = wallOnSide(cell, side);
    if (!isInteriorWall(edge, state.map)) {
      setMapFeedback("The outer edge of the map is already closed: click near an inner edge.");
      return;
    }
    const existing = state.map.walls.find((wall) => wallKey(wall) === wallKey(edge));
    if (clickMode === "doors") {
      if (existing?.door === undefined) placeDoor(edge);
      else toggleDoor(existing);
      return;
    }
    const placed: Wall = existing ?? edge;
    void send(TABLE_EVENTS.setWalls, {
      campaignId: state.campaignId,
      walls: [edge],
      isPresent: existing === undefined,
    }).then((ack) =>
      setMapFeedback(
        ack.ok
          ? `${wallKind(placed)} ${existing === undefined ? "placed" : "removed"} ${describeWall(edge)}.`
          : `Refused: ${ack.error.message}`,
      ),
    );
  }

  function placeDoor(edge: WallEdge): void {
    if (state === null) return;
    void send(TABLE_EVENTS.setWalls, {
      campaignId: state.campaignId,
      walls: [{ ...edge, door: { isOpen: false } }],
      isPresent: true,
    }).then((ack) =>
      setMapFeedback(
        ack.ok ? `Closed door placed ${describeWall(edge)}.` : `Refused: ${ack.error.message}`,
      ),
    );
  }

  function toggleDoor(door: Wall): void {
    if (state === null || door.door === undefined) return;
    const isOpen = !door.door.isOpen;
    const edge = { orientation: door.orientation, column: door.column, row: door.row };
    void send(TABLE_EVENTS.setDoor, { campaignId: state.campaignId, edge, isOpen }).then((ack) =>
      setMapFeedback(
        ack.ok
          ? `Door ${isOpen ? "opened" : "closed"} ${describeWall(edge)}.`
          : `Refused: ${ack.error.message}`,
      ),
    );
  }

  function onTokenDrop(tokenId: string, cell: GridPosition): void {
    if (state === null) return;
    const token = state.tokens.find((candidate) => candidate.id === tokenId);
    if (token === undefined) return;
    if (token.position.column === cell.column && token.position.row === cell.row) return;
    void send(TABLE_EVENTS.moveToken, {
      campaignId: state.campaignId,
      tokenId,
      position: cell,
    }).then((ack) =>
      setMapFeedback(
        ack.ok
          ? `${token.name} moved to ${describePosition(cell)}.`
          : `${token.name} cannot go there: ${ack.error.message}`,
      ),
    );
  }

  const placeAtOrCenter = placeAt ?? {
    column: Math.floor((state?.map.columns ?? 0) / 2),
    row: Math.floor((state?.map.rows ?? 0) / 2),
  };

  const tools = (
    <fieldset className="flex shrink-0 gap-2 border-tavern-700 bg-tavern-night p-2 lg:w-24 lg:flex-col lg:border-r">
      <legend className="sr-only">Map tool: what a click on the map does</legend>
      {CLICK_MODES.map((mode) => (
        <label
          key={mode.value}
          title={mode.description}
          className="flex min-h-14 min-w-16 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-tavern-600 bg-tavern-900 px-2 py-1 text-sm font-semibold text-parchment-200 hover:border-tavern-500 has-checked:border-gold-400 has-checked:bg-tavern-750 has-checked:text-gold-300 has-focus-visible:outline-3 has-focus-visible:outline-gold-300"
        >
          <input
            type="radio"
            name="gm-click-mode"
            value={mode.value}
            className="sr-only"
            aria-describedby={`gm-tool-${mode.value}`}
            checked={clickMode === mode.value}
            onChange={() => setClickMode(mode.value)}
          />
          <span aria-hidden="true" className="text-xl leading-none">
            {mode.symbol}
          </span>
          {mode.label}
        </label>
      ))}
      {CLICK_MODES.map((mode) => (
        <span key={mode.value} id={`gm-tool-${mode.value}`} hidden>
          {mode.description}
        </span>
      ))}
    </fieldset>
  );

  return (
    <TableLayout
      title={state === null ? "GM view" : `GM view: ${state.map.name}`}
      header={
        <>
          <ConnectionStatusBadge status={status} refusal={refusal} />
          <a
            href={playersViewHref}
            target="epiquest-player-view"
            rel="noopener"
            className="text-sm font-medium text-gold-300 underline hover:text-gold-400"
          >
            Open the player view (new window)
          </a>
          {state === null ? null : (
            <p role="status" className="text-sm font-medium text-gold-300">
              {mapFeedback}
            </p>
          )}
        </>
      }
      tools={state === null ? undefined : tools}
      overlay={
        state === null ? null : (
          <>
            {tray.isOpen ? (
              <DiceTrayPanel roll={roll} note={VISIBILITY_NOTES[visibility]} onClose={tray.close} />
            ) : null}
            <TokenCreateDialog
              open={newTokenAt !== null}
              cell={newTokenAt ?? placeAtOrCenter}
              map={state.map}
              campaignId={state.campaignId}
              players={players}
              send={send}
              onClose={() => setNewTokenAt(null)}
              onCreated={(message) => {
                setNewTokenAt(null);
                setMapFeedback(message);
              }}
            />
          </>
        )
      }
      map={
        state === null ? (
          <p>Loading the table…</p>
        ) : (
          <div className="flex w-full flex-col gap-3">
            <TableMap
              map={state.map}
              backgroundUrl={
                library === undefined || state.map.backgroundImageId === null
                  ? null
                  : library.imageUrl(state.map.backgroundImageId)
              }
              revealedCells={state.revealedCells}
              tokens={state.tokens.map((token) => ({
                ...token,
                isHiddenFromPlayers: !token.isVisibleToPlayers,
                vitality: vitalityOf(token.hitPoints),
              }))}
              fog="translucent"
              actingTokenId={state.combat?.currentTokenId ?? null}
              ruler={ruler}
              areas={[
                ...state.templates.map((template) => ({
                  ...template,
                  isHidden: !template.isVisibleToPlayers,
                })),
                ...(clickMode === "area" && draft !== null
                  ? [{ ...draft, id: "draft", isHidden: true }]
                  : []),
              ]}
              pings={pings}
              fitsViewport
              onCellActivate={onCellActivate}
              onTokenDrop={onTokenDrop}
            />
            <PingPanel campaignId={state.campaignId} map={state.map} pings={pings} send={send} />
            <RulerPanel
              ruler={ruler}
              map={state.map}
              onChange={setRuler}
              hint='To measure a distance, pick the "Measure" tool and click two cells.'
            />
          </div>
        )
      }
      tabs={
        state === null
          ? []
          : [
              {
                id: "chat",
                label: "Chat",
                content: (
                  <>
                    <ChatComposer
                      campaignId={state.campaignId}
                      send={send}
                      speakers={state.tokens.filter((token) => token.kind !== "object")}
                    />
                    <GmDiceRoller
                      visibility={visibility}
                      onVisibilityChange={setVisibility}
                      isTrayOpen={tray.isOpen}
                      onToggleTray={tray.toggle}
                      toggleRef={tray.toggleRef}
                    />
                    <section aria-labelledby="gm-log-title" className="space-y-3">
                      <h2
                        id="gm-log-title"
                        className="font-display text-lg font-bold text-parchment-50"
                      >
                        Messages and rolls
                      </h2>
                      <ChatLog
                        messages={state.chat.map((message) => ({
                          ...message,
                          isWhisper: message.to === "gm",
                        }))}
                        rolls={state.rolls.map((roll) => ({
                          ...roll,
                          isSecret: roll.visibility === "gm",
                        }))}
                      />
                    </section>
                  </>
                ),
              },
              {
                id: "combat",
                label: "Combat",
                content: (
                  <>
                    <GmAttackPanel state={state} send={send} />
                    {draft === null ? null : (
                      <GmAreaPanel
                        state={state}
                        send={send}
                        draft={draft}
                        onDraftChange={setAreaDraft}
                      />
                    )}
                    <GmSavePanel state={state} send={send} />
                    <GmCombatPanel state={state} send={send} />
                  </>
                ),
              },
              {
                id: "bestiary",
                label: "Bestiary",
                content: (
                  <GmBestiaryPanel
                    state={state}
                    send={send}
                    placeAt={placeAtOrCenter}
                    onPlaceAtChange={setPlaceAt}
                  />
                ),
              },
              { id: "rules", label: "Rules", content: <RulesLookup /> },
              {
                id: "journal",
                label: "Journal",
                content: (
                  <GmJournalPanel
                    campaignId={state.campaignId}
                    handouts={state.handouts}
                    send={send}
                  />
                ),
              },
              {
                id: "tokens",
                label: "Tokens",
                content: (
                  <>
                    <button
                      type="button"
                      onClick={() => setNewTokenAt(placeAtOrCenter)}
                      className={buttonClasses("quiet", "sm")}
                    >
                      Add a token…
                    </button>
                    <GmTokenTable tokens={state.tokens} players={players} />
                    <GmTokenControls state={state} send={send} players={players} />
                    <GmAddCharacter
                      state={state}
                      send={send}
                      placeAt={placeAtOrCenter}
                      players={players}
                    />
                  </>
                ),
              },
              {
                id: "map",
                label: "Map",
                content: (
                  <>
                    <p className="text-sm text-parchment-300">
                      Hatched cells are in fog for the players; dotted tokens are hidden from them;
                      thick dark lines are walls, short amber bars closed doors and dashed bars open
                      doors.
                    </p>
                    <WallList walls={state.map.walls} onDoorToggle={toggleDoor} />
                    {library === undefined ? null : (
                      <GmMapPicker
                        state={state}
                        send={send}
                        listMaps={library.list}
                        libraryHref={library.href}
                      />
                    )}
                    <GmMapControls state={state} send={send} />
                    <GmSavePoints campaignId={state.campaignId} send={send} />
                  </>
                ),
              },
            ]
      }
    />
  );
}
