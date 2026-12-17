import type { TableState, Wall } from "@epiquest/schemas";
import { describe, expect, it } from "vitest";
import { revealSight } from "./auto-fog.js";
import { createDemoTableState } from "./demo-table.js";
import { setDoor, setFogMode, moveToken } from "./table-actions.js";

const demo = createDemoTableState();
const lyra = demo.tokens.find((token) => token.kind === "character")!;
const DOOR_ROW = 4;

/** A wall down column 6, with a closed door on row 4; Lyra stands west of it. */
const partition: Wall[] = Array.from({ length: demo.map.rows }, (_, row) => ({
  orientation: "vertical",
  column: 6,
  row,
  ...(row === DOOR_ROW ? { door: { isOpen: false } } : {}),
}));

const manual: TableState = {
  ...demo,
  map: { ...demo.map, walls: partition },
  tokens: [{ ...lyra, position: { column: 1, row: DOOR_ROW } }],
  revealedCells: [],
};

function applied(previous: TableState, result: ReturnType<typeof setFogMode>): TableState {
  if (!result.ok) throw new Error(`Action rejected: ${result.code}`);
  return revealSight(previous, result.state);
}

const isRevealed = (state: TableState, column: number, row: number) =>
  state.revealedCells.some((cell) => cell.column === column && cell.row === row);

const automatic = applied(manual, setFogMode(manual, "automatic"));

describe("revealSight", () => {
  it("leaves the fog alone in manual mode", () => {
    const moved = moveToken(manual, lyra.id, { column: 2, row: DOOR_ROW });
    expect(applied(manual, moved).revealedCells).toEqual([]);
  });

  it("reveals what the characters see once the fog turns automatic, not behind a closed door", () => {
    expect(isRevealed(automatic, 5, DOOR_ROW)).toBe(true);
    expect(isRevealed(automatic, 7, DOOR_ROW)).toBe(false);
  });

  it("reveals the other side when the door opens, and keeps it once closed again", () => {
    const edge = { orientation: "vertical", column: 6, row: DOOR_ROW } as const;
    const opened = applied(automatic, setDoor(automatic, edge, true));
    expect(isRevealed(opened, 7, DOOR_ROW)).toBe(true);
    const closed = applied(opened, setDoor(opened, edge, false));
    expect(isRevealed(closed, 7, DOOR_ROW)).toBe(true);
  });

  it("does not let a character hidden from players reveal anything", () => {
    const hidden = { ...manual, tokens: [{ ...lyra, isVisibleToPlayers: false }] };
    expect(applied(hidden, setFogMode(hidden, "automatic")).revealedCells).toEqual([]);
  });

  it("returns the same state when neither the map nor the characters changed", () => {
    const next = { ...automatic, revision: automatic.revision + 1 };
    expect(revealSight(automatic, next)).toBe(next);
  });
});
