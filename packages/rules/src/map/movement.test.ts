import { describe, expect, it } from "vitest";
import { movementCost, reachableCells } from "./movement.js";
import { wallOnSide, type Wall } from "./walls.js";

const size = { columns: 10, rows: 10 };
const at = (column: number, row: number) => ({ column, row });

describe("movementCost", () => {
  it("counts every step as one cell, diagonals included (SRD grid)", () => {
    expect(movementCost([], size, at(0, 0), at(3, 3), 6)).toBe(3);
    expect(movementCost([], size, at(0, 0), at(4, 1), 6)).toBe(4);
    expect(movementCost([], size, at(2, 2), at(2, 2), 0)).toBe(0);
  });

  it("refuses a walk longer than the allowance", () => {
    expect(movementCost([], size, at(0, 0), at(7, 0), 6)).toBeNull();
    expect(movementCost([], size, at(0, 0), at(6, 0), 6)).toBe(6);
  });

  it("goes around a wall, and pays for the detour", () => {
    // A wall east of (0,0), (0,1) and (0,2): from (0,1) to (1,1), the way round goes down to
    // row 3, across, and back up; no diagonal may cut the wall's end at (0,2)/(1,3).
    const walls = [0, 1, 2].map((row) => wallOnSide(at(0, row), "east"));
    expect(movementCost(walls, size, at(0, 1), at(1, 1), 6)).toBe(5);
    expect(movementCost(walls, size, at(0, 1), at(1, 1), 4)).toBeNull();
  });

  it("does not cut a corner touched by a wall", () => {
    const walls = [wallOnSide(at(0, 0), "east")];
    // Diagonal (0,0) → (1,1): the way through (1,0) crosses the wall, so two steps are needed.
    expect(movementCost(walls, size, at(0, 0), at(1, 1), 6)).toBe(2);
  });

  it("walks through an open door, not a closed one", () => {
    const door = (isOpen: boolean): Wall => ({ ...wallOnSide(at(0, 0), "east"), door: { isOpen } });
    expect(movementCost([door(true)], size, at(0, 0), at(1, 0), 1)).toBe(1);
    expect(movementCost([door(false)], size, at(0, 0), at(1, 0), 1)).toBeNull();
  });

  it("finds nothing behind a closed room", () => {
    const room = (["north", "south", "east", "west"] as const).map((side) =>
      wallOnSide(at(5, 5), side),
    );
    expect(movementCost(room, size, at(0, 0), at(5, 5), 20)).toBeNull();
  });
});

describe("reachableCells", () => {
  it("lists the cells within reach with their cost, inside the map", () => {
    const cells = reachableCells([], size, at(0, 0), 1);
    expect([...cells.entries()].sort()).toEqual([
      ["0:0", 0],
      ["0:1", 1],
      ["1:0", 1],
      ["1:1", 1],
    ]);
  });
});

describe("walking only where allowed", () => {
  it("keeps the walk inside the allowed cells, corners included", () => {
    // Only row 0 is allowed: (2,0) is two steps away, and (1,1) cannot be reached.
    const rowZero = (cell: { row: number }) => cell.row === 0;
    expect(movementCost([], size, at(0, 0), at(2, 0), 6, rowZero)).toBe(2);
    expect(movementCost([], size, at(0, 0), at(1, 1), 6, rowZero)).toBeNull();
  });

  it("does not let a diagonal pass by a cell it may not enter", () => {
    const notCorner = (cell: { column: number; row: number }) =>
      !(cell.column === 1 && cell.row === 0);
    expect(movementCost([], size, at(0, 0), at(1, 1), 1, notCorner)).toBeNull();
    expect(movementCost([], size, at(0, 0), at(1, 1), 2, notCorner)).toBe(2);
  });
});
