"use client";

import { CELL_SIDES, isInteriorWall, wallOnSide, type CellSide } from "@epiquest/rules";
import {
  TABLE_EVENTS,
  type FogMode,
  type GridPosition,
  type TableAck,
  type TableState,
} from "@epiquest/schemas";
import { useId, useState, type FormEvent, type KeyboardEvent } from "react";
import { CELL_SIDE_LABELS, describePosition } from "../labels";
import { describeDistance, feetToMetres, gmMovement, metresToFeet } from "../movement";
import type { TablePlayer } from "../players";
import { ConditionToggles } from "./ConditionToggles";
import { buttonClasses, controlClasses } from "@/shared/components";

export type SendAction = (event: string, payload: unknown) => Promise<TableAck>;

/** One-cell move per arrow key. */
const ARROW_MOVES: Record<string, { label: string; column: number; row: number }> = {
  ArrowUp: { label: "Up", column: 0, row: -1 },
  ArrowLeft: { label: "Left", column: -1, row: 0 },
  ArrowRight: { label: "Right", column: 1, row: 0 },
  ArrowDown: { label: "Down", column: 0, row: 1 },
};

const FIELD = controlClasses;
const BUTTON = buttonClasses("quiet", "sm");

/** Sends an intent and keeps the outcome as a sentence, announced in a status region. */
function useGmAction(send: SendAction, campaignId: string) {
  const [feedback, setFeedback] = useState("");
  async function run(event: string, payload: object, success: string): Promise<void> {
    const ack = await send(event, { campaignId, ...payload });
    setFeedback(ack.ok ? success : `Refused: ${ack.error.message}`);
  }
  return { feedback, setFeedback, run };
}

function Feedback({ text }: { text: string }) {
  return (
    <p role="status" className="min-h-6 font-medium">
      {text}
    </p>
  );
}

/**
 * GM controls for tokens: selection, visibility, moves and hit points. The client sends intents;
 * the server validates, applies and broadcasts them (ARCH-12). Everything works from the keyboard
 * (A11Y-05): the arrow keys move the selected token when a move button has focus.
 */
export function GmTokenControls({
  state,
  send,
  players = [],
}: {
  state: TableState;
  send: SendAction;
  /** The game's players, to whom a token can be given. */
  players?: readonly TablePlayer[];
}) {
  const ids = useId();
  const [selectedId, setSelectedId] = useState(state.tokens[0]?.id ?? "");
  const { feedback, run } = useGmAction(send, state.campaignId);
  const selected = state.tokens.find((token) => token.id === selectedId) ?? state.tokens[0];

  function move(delta: { column: number; row: number }): void {
    if (selected === undefined) return;
    const position = {
      column: selected.position.column + delta.column,
      row: selected.position.row + delta.row,
    };
    void run(
      TABLE_EVENTS.moveToken,
      { tokenId: selected.id, position },
      `${selected.name} moved to ${describePosition(position)}.`,
    );
  }

  function onMoveKeyDown(event: KeyboardEvent<HTMLFieldSetElement>): void {
    const delta = ARROW_MOVES[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    move(delta);
  }

  function onHitPoints(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (selected === undefined) return;
    const current = Number(new FormData(event.currentTarget).get("current"));
    void run(
      TABLE_EVENTS.setHitPoints,
      { tokenId: selected.id, current },
      `${selected.name}'s HP: ${current}.`,
    );
  }

  function onSpeed(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (selected === undefined) return;
    const speed = metresToFeet(Number(new FormData(event.currentTarget).get("speed")));
    void run(
      TABLE_EVENTS.setTokenSpeed,
      { tokenId: selected.id, speed },
      `${selected.name}'s speed: ${describeDistance(speed)}.`,
    );
  }

  if (selected === undefined) return <p>No tokens on the map.</p>;
  const { left, stuck } = gmMovement(selected);
  const ownerName = (ownerId: string | null) =>
    ownerId === null
      ? "nobody"
      : (players.find((player) => player.id === ownerId)?.name ?? "a former player");

  return (
    <section aria-labelledby={`${ids}-title`} className="space-y-4">
      <h2 id={`${ids}-title`} className="font-display text-lg font-bold text-parchment-50">
        Token controls
      </h2>
      <Feedback text={feedback} />

      <button
        type="button"
        className={BUTTON}
        onClick={() =>
          void run(TABLE_EVENTS.newRound, {}, "New round: every token has its whole movement back.")
        }
      >
        New round (everyone&apos;s movement back)
      </button>
      <p className="text-sm">
        In combat, each token gets its movement back at the start of its turn.
      </p>

      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1">
          Selected token
          <select
            className={FIELD}
            value={selected.id}
            onChange={(event) => setSelectedId(event.target.value)}
          >
            {state.tokens.map((token) => (
              <option key={token.id} value={token.id}>
                {token.name} ({describePosition(token.position)})
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="h-6 w-6 accent-gold-400"
            checked={selected.isVisibleToPlayers}
            onChange={(event) =>
              void run(
                TABLE_EVENTS.setTokenVisibility,
                { tokenId: selected.id, isVisibleToPlayers: event.target.checked },
                `${selected.name} ${event.target.checked ? "visible to players" : "hidden from players"}.`,
              )
            }
          />
          Visible to players
        </label>
        <button
          type="button"
          className={BUTTON}
          onClick={() =>
            void run(
              TABLE_EVENTS.removeToken,
              { tokenId: selected.id },
              `${selected.name} removed from the map.`,
            )
          }
        >
          Remove from the map
        </button>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1">
          Player
          <select
            className={FIELD}
            value={selected.ownerId ?? ""}
            onChange={(event) => {
              const ownerId = event.target.value === "" ? null : event.target.value;
              void run(
                TABLE_EVENTS.setTokenOwner,
                { tokenId: selected.id, ownerId },
                ownerId === null
                  ? `${selected.name} is the GM's alone.`
                  : `${selected.name} given to ${ownerName(ownerId)}.`,
              );
            }}
          >
            <option value="">Nobody (GM only)</option>
            {selected.ownerId !== null &&
            !players.some((player) => player.id === selected.ownerId) ? (
              <option value={selected.ownerId}>A former player</option>
            ) : null}
            {players.map((player) => (
              <option key={player.id} value={player.id}>
                {player.name}
              </option>
            ))}
          </select>
        </label>
        <form
          onSubmit={onSpeed}
          className="flex items-end gap-2"
          key={`${selected.id}-${selected.speed}`}
        >
          <label className="flex flex-col gap-1">
            Speed (m)
            <input
              name="speed"
              type="number"
              min={0}
              max={feetToMetres(300)}
              step={1.5}
              required
              defaultValue={feetToMetres(selected.speed)}
              className={`${FIELD} w-24`}
            />
          </label>
          <button type="submit" className={BUTTON}>
            Apply speed
          </button>
        </form>
      </div>

      <div className="space-y-2">
        <p>
          Movement left: {describeDistance(left)} of {describeDistance(selected.speed)}
          {selected.extraMovement > 0
            ? `, plus ${describeDistance(selected.extraMovement)} from Dashing`
            : ""}
          {stuck === null ? "" : ` (cannot move: ${stuck})`}.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={BUTTON}
            onClick={() =>
              void run(
                TABLE_EVENTS.dash,
                { tokenId: selected.id },
                `${selected.name} Dashes: ${describeDistance(selected.speed)} more this turn.`,
              )
            }
          >
            Dash (+{describeDistance(selected.speed)})
          </button>
          <button
            type="button"
            className={BUTTON}
            onClick={() =>
              void run(
                TABLE_EVENTS.newRound,
                { tokenId: selected.id },
                `${selected.name} has its whole movement back.`,
              )
            }
          >
            Give {selected.name} its movement back
          </button>
        </div>
      </div>

      <fieldset onKeyDown={onMoveKeyDown} className="space-y-2">
        <legend className="font-medium">Move {selected.name} (arrow keys or buttons)</legend>
        <div className="flex flex-wrap gap-2">
          {Object.values(ARROW_MOVES).map((delta) => (
            <button key={delta.label} type="button" className={BUTTON} onClick={() => move(delta)}>
              {delta.label}
            </button>
          ))}
        </div>
      </fieldset>

      <ConditionToggles token={selected} campaignId={state.campaignId} send={send} />

      {selected.hitPoints === null ? null : (
        <form
          onSubmit={onHitPoints}
          className="flex flex-wrap items-end gap-2"
          key={`${selected.id}-${selected.hitPoints.current}`}
        >
          <label className="flex flex-col gap-1">
            Current HP (maximum {selected.hitPoints.maximum})
            <input
              name="current"
              type="number"
              min={0}
              max={selected.hitPoints.maximum}
              required
              defaultValue={selected.hitPoints.current}
              className={FIELD}
            />
          </label>
          <button type="submit" className={BUTTON}>
            Apply HP
          </button>
        </form>
      )}
    </section>
  );
}

/**
 * GM controls for the map, from the keyboard: fog, walls and doors over a rectangular area
 * (A11Y-05). Doors open and close from the wall list.
 * The tool rail offers the same with a click on the map.
 */
export function GmMapControls({ state, send }: { state: TableState; send: SendAction }) {
  const ids = useId();
  const { feedback, setFeedback, run } = useGmAction(send, state.campaignId);

  function onFog(form: HTMLFormElement | null, isRevealed: boolean): void {
    if (form === null || !form.reportValidity()) return;
    const data = new FormData(form);
    const cells = rectangle(
      { column: Number(data.get("fromColumn")) - 1, row: Number(data.get("fromRow")) - 1 },
      { column: Number(data.get("toColumn")) - 1, row: Number(data.get("toRow")) - 1 },
    );
    void run(
      TABLE_EVENTS.setFog,
      { cells, isRevealed },
      `${cells.length} cells ${isRevealed ? "revealed" : "covered"}.`,
    );
  }

  function onWalls(form: HTMLFormElement | null, isPresent: boolean, isDoor = false): void {
    if (form === null || !form.reportValidity()) return;
    const data = new FormData(form);
    const side = data.get("side") as CellSide;
    const cells = rectangle(
      { column: Number(data.get("wallFromColumn")) - 1, row: Number(data.get("wallFromRow")) - 1 },
      { column: Number(data.get("wallToColumn")) - 1, row: Number(data.get("wallToRow")) - 1 },
    );
    // Sides on the outer edge are ignored: the map border is already closed (ADR 0004).
    const walls = cells
      .map((cell) => wallOnSide(cell, side))
      .filter((wall) => isInteriorWall(wall, state.map))
      .map((wall) => (isDoor ? { ...wall, door: { isOpen: false } } : wall));
    if (walls.length === 0) {
      setFeedback("No walls to change: this side of the area is the outer edge of the map.");
      return;
    }
    const noun = isDoor ? "closed door" : "wall";
    void run(
      TABLE_EVENTS.setWalls,
      { walls, isPresent },
      `${walls.length} ${noun}${walls.length > 1 ? "s" : ""} ${isPresent ? "placed" : "removed"}.`,
    );
  }

  return (
    <section aria-labelledby={`${ids}-title`} className="space-y-4">
      <h2 id={`${ids}-title`} className="font-display text-lg font-bold text-parchment-50">
        Map controls
      </h2>
      <Feedback text={feedback} />
      <fieldset className="space-y-1">
        <legend className="font-medium">Fog mode</legend>
        {FOG_MODES.map((mode) => (
          <label key={mode.value} className="flex items-start gap-2">
            <input
              type="radio"
              name={`${ids}-fog-mode`}
              value={mode.value}
              checked={state.fogMode === mode.value}
              onChange={() =>
                void run(TABLE_EVENTS.setFogMode, { mode: mode.value }, mode.announcement)
              }
              className="mt-1"
            />
            <span>
              <span className="font-medium">{mode.label}</span>: {mode.description}
            </span>
          </label>
        ))}
      </fieldset>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onFog(event.currentTarget, true);
        }}
        className="space-y-2"
        aria-labelledby={`${ids}-fog`}
      >
        <h3 id={`${ids}-fog`} className="font-display font-semibold text-gold-300">
          Fog (rectangular area, counted from 1)
        </h3>
        <div className="flex flex-wrap items-end gap-2">
          {(
            [
              ["fromColumn", "From column", 1, state.map.columns],
              ["toColumn", "To column", state.map.columns, state.map.columns],
              ["fromRow", "From row", 1, state.map.rows],
              ["toRow", "To row", state.map.rows, state.map.rows],
            ] as const
          ).map(([name, label, initial, maximum]) => (
            <label key={name} className="flex flex-col gap-1">
              {label}
              <input
                name={name}
                type="number"
                min={1}
                max={maximum}
                required
                defaultValue={initial}
                className={`${FIELD} w-24`}
              />
            </label>
          ))}
          <button type="submit" className={BUTTON}>
            Reveal area
          </button>
          <button
            type="button"
            className={BUTTON}
            onClick={(event) => onFog(event.currentTarget.form, false)}
          >
            Cover area
          </button>
        </div>
      </form>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          onWalls(event.currentTarget, true);
        }}
        className="space-y-2"
        aria-labelledby={`${ids}-walls`}
      >
        <h3 id={`${ids}-walls`} className="font-display font-semibold text-gold-300">
          Walls and doors (on one side of each cell in an area, counted from 1)
        </h3>
        <div className="flex flex-wrap items-end gap-2">
          {(
            [
              ["wallFromColumn", "Start column", state.map.columns],
              ["wallFromRow", "Start row", state.map.rows],
              ["wallToColumn", "End column", state.map.columns],
              ["wallToRow", "End row", state.map.rows],
            ] as const
          ).map(([name, label, maximum]) => (
            <label key={name} className="flex flex-col gap-1">
              {label}
              <input
                name={name}
                type="number"
                min={1}
                max={maximum}
                required
                defaultValue={1}
                className={`${FIELD} w-24`}
              />
            </label>
          ))}
          <label className="flex flex-col gap-1">
            Cell side
            <select name="side" defaultValue="east" className={FIELD}>
              {CELL_SIDES.map((side) => (
                <option key={side} value={side}>
                  {CELL_SIDE_LABELS[side]}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className={BUTTON}>
            Place walls
          </button>
          <button
            type="button"
            className={BUTTON}
            onClick={(event) => onWalls(event.currentTarget.form, false)}
          >
            Remove walls
          </button>
          <button
            type="button"
            className={BUTTON}
            onClick={(event) => onWalls(event.currentTarget.form, true, true)}
          >
            Place closed doors
          </button>
        </div>
      </form>
    </section>
  );
}

const FOG_MODES: { value: FogMode; label: string; description: string; announcement: string }[] = [
  {
    value: "manual",
    label: "By hand",
    description: "you reveal and cover cells yourself.",
    announcement: "Fog by hand: reveal cells yourself.",
  },
  {
    value: "automatic",
    label: "Automatic",
    description:
      "the cells the characters see are revealed as they move or a door opens, and stay revealed.",
    announcement: "Automatic fog: what the characters see is revealed.",
  },
];

/** Every cell of the rectangle between two corners, given in any order. */
export function rectangle(first: GridPosition, second: GridPosition): GridPosition[] {
  const cells: GridPosition[] = [];
  for (let row = Math.min(first.row, second.row); row <= Math.max(first.row, second.row); row++) {
    for (
      let column = Math.min(first.column, second.column);
      column <= Math.max(first.column, second.column);
      column++
    ) {
      cells.push({ column, row });
    }
  }
  return cells;
}
