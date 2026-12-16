import { describe, expect, it } from "vitest";
import { movementCost, reachableCells } from "./movement.js";
import { wallOnSide } from "./walls.js";

const size = { columns: 10, rows: 10 };
const at = (column: number, row: number) => ({ column, row });

describe("movementCost", () => {
  it("counts every step as one cell, diagonals included (5e)", () => {
    expect(movementCost([], size, at(0, 0), at(3, 3), 6)).toBe(3);
    expect(movementCost([], size, at(0, 0), at(4, 1), 6)).toBe(4);
    expect(movementCost([], size, at(2, 2), at(2, 2), 0)).toBe(0);
  });

  it("refuses a move longer than the allowance", () => {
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

  it("finds nothing behind a closed room", () => {
    const room = [
      wallOnSide(at(5, 5), "north"),
      wallOnSide(at(5, 5), "south"),
      wallOnSide(at(5, 5), "east"),
      wallOnSide(at(5, 5), "west"),
    ];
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
