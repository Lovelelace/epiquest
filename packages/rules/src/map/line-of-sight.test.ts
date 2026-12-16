import { describe, expect, it } from "vitest";
import { hasLineOfSight, visibleCells } from "./line-of-sight.js";
import type { GridCell, Wall } from "./walls.js";

const cell = (column: number, row: number): GridCell => ({ column, row });
const vertical = (column: number, row: number): Wall => ({
  orientation: "vertical",
  column,
  row,
});
const horizontal = (column: number, row: number): Wall => ({
  orientation: "horizontal",
  column,
  row,
});
const withDoor = (wall: Wall, isOpen: boolean): Wall => ({ ...wall, door: { isOpen } });
const keyOf = (target: GridCell) => `${target.column}:${target.row}`;
const MAP = { columns: 12, rows: 9 };

describe("hasLineOfSight", () => {
  it("sees its own cell and any cell on a map without walls", () => {
    expect(hasLineOfSight([], MAP, cell(2, 2), cell(2, 2))).toBe(true);
    expect(hasLineOfSight([], MAP, cell(0, 0), cell(11, 8))).toBe(true);
  });

  it("does not see a neighbor behind a wall, in both directions", () => {
    const walls = [vertical(2, 1)];
    expect(hasLineOfSight(walls, MAP, cell(1, 1), cell(2, 1))).toBe(false);
    expect(hasLineOfSight(walls, MAP, cell(2, 1), cell(1, 1))).toBe(false);
    expect(hasLineOfSight(walls, MAP, cell(1, 1), cell(1, 2))).toBe(true);
  });

  it("does not see behind a wall line, but sees past its end", () => {
    // Wall between columns 2 and 3, on rows 1 to 3.
    const walls = [1, 2, 3].map((row) => vertical(3, row));
    expect(hasLineOfSight(walls, MAP, cell(0, 2), cell(4, 2))).toBe(false);
    expect(hasLineOfSight(walls, MAP, cell(0, 2), cell(6, 2))).toBe(false);
    expect(hasLineOfSight(walls, MAP, cell(0, 2), cell(3, 0))).toBe(true);
  });

  it("is stopped by a closed door and sees through an open door", () => {
    expect(hasLineOfSight([withDoor(vertical(2, 1), false)], MAP, cell(0, 1), cell(4, 1))).toBe(
      false,
    );
    expect(hasLineOfSight([withDoor(vertical(2, 1), true)], MAP, cell(0, 1), cell(4, 1))).toBe(
      true,
    );
  });

  describe("through a grid corner", () => {
    it("is not stopped by a single wall that ends on the corner", () => {
      expect(hasLineOfSight([vertical(1, 0)], MAP, cell(0, 0), cell(1, 1))).toBe(true);
      expect(hasLineOfSight([horizontal(0, 1)], MAP, cell(0, 0), cell(1, 1))).toBe(true);
    });

    it("is stopped by two walls in a straight line that meet on the corner", () => {
      const walls = [vertical(1, 0), vertical(1, 1)];
      expect(hasLineOfSight(walls, MAP, cell(0, 0), cell(1, 1))).toBe(false);
      expect(hasLineOfSight(walls, MAP, cell(0, 0), cell(2, 2))).toBe(false);
    });

    it("is stopped by two walls that form an angle on the corner", () => {
      expect(hasLineOfSight([vertical(1, 0), horizontal(0, 1)], MAP, cell(0, 0), cell(1, 1))).toBe(
        false,
      );
      expect(hasLineOfSight([horizontal(1, 1), vertical(1, 1)], MAP, cell(0, 0), cell(1, 1))).toBe(
        false,
      );
    });

    it("finds the corner in the middle of a long segment", () => {
      // The segment from (0, 0) to (3, 1) goes through the corner at column 2, row 1.
      const walls = [vertical(2, 0), vertical(2, 1)];
      expect(hasLineOfSight(walls, MAP, cell(0, 0), cell(3, 1))).toBe(false);
      expect(hasLineOfSight([vertical(2, 0)], MAP, cell(0, 0), cell(3, 1))).toBe(true);
    });
  });

  it("refuses a cell outside the map", () => {
    expect(() => hasLineOfSight([], MAP, cell(12, 0), cell(0, 0))).toThrow(RangeError);
    expect(() => hasLineOfSight([], MAP, cell(0, 0), cell(0, 9))).toThrow(RangeError);
  });

  it("refuses a cell with a non-integer coordinate instead of seeing through walls", () => {
    expect(() => hasLineOfSight([vertical(2, 1)], MAP, cell(0.5, 1), cell(4, 1))).toThrow(
      RangeError,
    );
  });

  it("gives the same answer in both directions, whatever the walls", () => {
    let seed = 42;
    const next = (max: number) => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed % max;
    };
    const walls = Array.from({ length: 30 }, () =>
      next(2) === 0 ? vertical(1 + next(7), next(8)) : horizontal(next(8), 1 + next(7)),
    );
    for (let index = 0; index < 500; index++) {
      const first = cell(next(8), next(8));
      const second = cell(next(8), next(8));
      expect(hasLineOfSight(walls, MAP, first, second)).toBe(
        hasLineOfSight(walls, MAP, second, first),
      );
    }
  });
});

describe("visibleCells", () => {
  const SIZE = { columns: 5, rows: 4 };

  it("sees the whole map when there is no wall, row by row", () => {
    const cells = visibleCells([], SIZE, cell(2, 1));
    expect(cells).toHaveLength(20);
    expect(cells.slice(0, 2)).toEqual([cell(0, 0), cell(1, 0)]);
  });

  it("only sees the inside of a closed room, and the room is hidden from outside", () => {
    // Room of cells (1, 1) and (2, 1), closed on all sides.
    const room = [
      vertical(1, 1),
      vertical(3, 1),
      horizontal(1, 1),
      horizontal(2, 1),
      horizontal(1, 2),
      horizontal(2, 2),
    ];
    expect(visibleCells(room, SIZE, cell(1, 1))).toEqual([cell(1, 1), cell(2, 1)]);
    const fromOutside = visibleCells(room, SIZE, cell(4, 3)).map(keyOf);
    expect(fromOutside).not.toContain("1:1");
    expect(fromOutside).not.toContain("2:1");
  });

  it("sees into the ruins of the demo map through their entrance", () => {
    // Ruins of the demo table: cells (8..10, 5..7), entrance on the west side of (8, 6).
    const ruins = [
      ...[8, 9, 10].map((column) => horizontal(column, 5)),
      ...[8, 9, 10].map((column) => horizontal(column, 8)),
      vertical(8, 5),
      vertical(8, 7),
      ...[5, 6, 7].map((row) => vertical(11, row)),
    ];
    const size = { columns: 12, rows: 9 };
    const boss = "9:6";
    expect(visibleCells(ruins, size, cell(1, 1)).map(keyOf)).not.toContain(boss);
    expect(visibleCells(ruins, size, cell(5, 6)).map(keyOf)).toContain(boss);
    const closed = [...ruins, withDoor(vertical(8, 6), false)];
    expect(visibleCells(closed, size, cell(5, 6)).map(keyOf)).not.toContain(boss);
  });

  it("refuses a viewer outside the map", () => {
    expect(() => visibleCells([], SIZE, cell(5, 0))).toThrow(RangeError);
    expect(() => visibleCells([], SIZE, cell(0, -1))).toThrow(RangeError);
  });
});
