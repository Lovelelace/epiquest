import { describe, expect, it } from "vitest";
import {
  blockingWallKeys,
  cellsAlongWall,
  isInteriorWall,
  isMoveBlocked,
  isOpenDoor,
  wallBetween,
  wallKey,
  wallOnSide,
  type Wall,
  type WallEdge,
} from "./walls.js";

const SIZE = { columns: 5, rows: 4 };
const cell = (column: number, row: number) => ({ column, row });
const vertical = (column: number, row: number): WallEdge => ({
  orientation: "vertical",
  column,
  row,
});
const horizontal = (column: number, row: number): WallEdge => ({
  orientation: "horizontal",
  column,
  row,
});
const door = (column: number, row: number, isOpen: boolean): Wall => ({
  ...vertical(column, row),
  door: { isOpen },
});

describe("wallOnSide", () => {
  it("writes each edge in a single form, whichever cell looks at it", () => {
    expect(wallOnSide(cell(1, 1), "east")).toEqual(wallOnSide(cell(2, 1), "west"));
    expect(wallOnSide(cell(1, 1), "south")).toEqual(wallOnSide(cell(1, 2), "north"));
  });

  it("places vertical walls on the left and horizontal walls at the top of the cell", () => {
    expect(wallOnSide(cell(2, 3), "west")).toEqual(vertical(2, 3));
    expect(wallOnSide(cell(2, 3), "east")).toEqual(vertical(3, 3));
    expect(wallOnSide(cell(2, 3), "north")).toEqual(horizontal(2, 3));
    expect(wallOnSide(cell(2, 3), "south")).toEqual(horizontal(2, 4));
  });
});

describe("isInteriorWall", () => {
  it("accepts a wall between two cells of the map", () => {
    expect(isInteriorWall(vertical(1, 0), SIZE)).toBe(true);
    expect(isInteriorWall(vertical(4, 3), SIZE)).toBe(true);
    expect(isInteriorWall(horizontal(0, 1), SIZE)).toBe(true);
    expect(isInteriorWall(horizontal(4, 3), SIZE)).toBe(true);
  });

  it("rejects a wall on the map border", () => {
    expect(isInteriorWall(vertical(0, 1), SIZE)).toBe(false);
    expect(isInteriorWall(vertical(5, 1), SIZE)).toBe(false);
    expect(isInteriorWall(horizontal(1, 0), SIZE)).toBe(false);
    expect(isInteriorWall(horizontal(1, 4), SIZE)).toBe(false);
  });

  it("rejects a wall outside the map", () => {
    expect(isInteriorWall(vertical(2, 4), SIZE)).toBe(false);
    expect(isInteriorWall(horizontal(5, 2), SIZE)).toBe(false);
  });
});

describe("cellsAlongWall", () => {
  it("gives the two cells separated by a wall", () => {
    expect(cellsAlongWall(vertical(2, 1))).toEqual([cell(1, 1), cell(2, 1)]);
    expect(cellsAlongWall(horizontal(2, 1))).toEqual([cell(2, 0), cell(2, 1)]);
  });
});

describe("wallKey", () => {
  it("distinguishes orientation at the same position", () => {
    expect(wallKey(vertical(1, 1))).not.toBe(wallKey(horizontal(1, 1)));
  });
});

describe("wallBetween", () => {
  it("gives the shared edge of two neighboring cells", () => {
    expect(wallBetween(cell(1, 1), cell(2, 1))).toEqual(vertical(2, 1));
    expect(wallBetween(cell(2, 1), cell(1, 1))).toEqual(vertical(2, 1));
    expect(wallBetween(cell(1, 1), cell(1, 2))).toEqual(horizontal(1, 2));
    expect(wallBetween(cell(1, 2), cell(1, 1))).toEqual(horizontal(1, 2));
  });

  it("returns null for diagonal, distant or identical cells", () => {
    expect(wallBetween(cell(1, 1), cell(2, 2))).toBeNull();
    expect(wallBetween(cell(1, 1), cell(3, 1))).toBeNull();
    expect(wallBetween(cell(1, 1), cell(1, 1))).toBeNull();
  });
});

describe("isMoveBlocked", () => {
  it("allows a step without a wall", () => {
    expect(isMoveBlocked([], SIZE, cell(1, 1), cell(2, 1))).toBe(false);
  });

  it("blocks a step that crosses a wall, in both directions", () => {
    const walls = [vertical(2, 1)];
    expect(isMoveBlocked(walls, SIZE, cell(1, 1), cell(2, 1))).toBe(true);
    expect(isMoveBlocked(walls, SIZE, cell(2, 1), cell(1, 1))).toBe(true);
  });

  it("blocks a step even if a detour exists: the token does not cross the wall", () => {
    expect(isMoveBlocked([horizontal(1, 2)], SIZE, cell(1, 1), cell(1, 2))).toBe(true);
  });

  it("does not block a step along a wall", () => {
    expect(isMoveBlocked([vertical(2, 1)], SIZE, cell(1, 1), cell(1, 2))).toBe(false);
  });

  it("accepts a long move that can go around walls", () => {
    const walls = [vertical(2, 0), vertical(2, 1), vertical(2, 2)];
    expect(isMoveBlocked(walls, SIZE, cell(0, 0), cell(4, 0))).toBe(false);
  });

  it("rejects a long move into a closed room", () => {
    // Closed room around cell (3, 1): walls on its four sides.
    const room = [vertical(3, 1), vertical(4, 1), horizontal(3, 1), horizontal(3, 2)];
    expect(isMoveBlocked(room, SIZE, cell(0, 0), cell(3, 1))).toBe(true);
    expect(isMoveBlocked(room, SIZE, cell(3, 1), cell(0, 3))).toBe(true);
  });

  it("rejects a long move to the other side of a wall that splits the map", () => {
    const wall = [0, 1, 2, 3].map((row) => vertical(2, row));
    expect(isMoveBlocked(wall, SIZE, cell(0, 0), cell(4, 3))).toBe(true);
  });

  it("does not block a token that stays in place", () => {
    expect(isMoveBlocked([vertical(2, 1)], SIZE, cell(1, 1), cell(1, 1))).toBe(false);
  });

  it("explores a whole 100 × 100 map before concluding that no path exists", () => {
    const large = { columns: 100, rows: 100 };
    // Impossible path: the whole map is explored before concluding.
    const fence = Array.from({ length: 100 }, (_, row) => vertical(99, row));
    expect(isMoveBlocked(fence, large, cell(0, 0), cell(99, 99))).toBe(true);
  });

  it("blocks a step through a closed door and allows it through an open door", () => {
    expect(isMoveBlocked([door(2, 1, false)], SIZE, cell(1, 1), cell(2, 1))).toBe(true);
    expect(isMoveBlocked([door(2, 1, true)], SIZE, cell(1, 1), cell(2, 1))).toBe(false);
  });

  it("enters a closed room only once its door is open", () => {
    const room = (isOpen: boolean) => [
      door(3, 1, isOpen),
      vertical(4, 1),
      horizontal(3, 1),
      horizontal(3, 2),
    ];
    expect(isMoveBlocked(room(false), SIZE, cell(0, 0), cell(3, 1))).toBe(true);
    expect(isMoveBlocked(room(true), SIZE, cell(0, 0), cell(3, 1))).toBe(false);
  });
});

describe("blockingWallKeys", () => {
  it("keeps walls and closed doors, and leaves out open doors", () => {
    const walls = [vertical(1, 0), door(2, 0, false), door(3, 0, true)];
    expect(blockingWallKeys(walls)).toEqual(new Set(["v:1:0", "v:2:0"]));
  });

  it("treats a wall without a door as closed", () => {
    expect(isOpenDoor(vertical(1, 0))).toBe(false);
    expect(isOpenDoor(door(1, 0, false))).toBe(false);
    expect(isOpenDoor(door(1, 0, true))).toBe(true);
  });
});
