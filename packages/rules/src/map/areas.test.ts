import { describe, expect, it } from "vitest";
import { areaCells } from "./areas.js";

const key = (cells: { column: number; row: number }[]) =>
  cells.map((cell) => `${cell.column},${cell.row}`).sort();

describe("areaCells", () => {
  it("draws a 10-foot sphere as a disc of cells around its center", () => {
    const cells = areaCells(
      { shape: "sphere", origin: { column: 5, row: 5 }, toward: { column: 5, row: 5 }, size: 10 },
      11,
      11,
    );
    // Radius 2 cells: the center, 4 + 4 + 4 straight neighbors at 1 and 2, 4 diagonals at √2, 8 at √5 > 2 left out.
    expect(cells).toHaveLength(13);
    expect(key(cells)).toContain("5,3");
    expect(key(cells)).toContain("6,6");
    expect(key(cells)).not.toContain("7,7");
  });

  it("starts a cone next to the caster and widens it with the distance", () => {
    const cells = areaCells(
      { shape: "cone", origin: { column: 0, row: 5 }, toward: { column: 9, row: 5 }, size: 15 },
      10,
      11,
    );
    expect(key(cells)).toEqual(
      key([
        { column: 1, row: 5 },
        { column: 2, row: 4 },
        { column: 2, row: 5 },
        { column: 2, row: 6 },
        { column: 3, row: 4 },
        { column: 3, row: 5 },
        { column: 3, row: 6 },
      ]),
    );
  });

  it("follows a line of the given length and width, in any direction", () => {
    const straight = areaCells(
      { shape: "line", origin: { column: 0, row: 0 }, toward: { column: 9, row: 0 }, size: 30 },
      10,
      3,
    );
    expect(key(straight)).toEqual(key([1, 2, 3, 4, 5, 6].map((column) => ({ column, row: 0 }))));
    const diagonal = areaCells(
      { shape: "line", origin: { column: 0, row: 0 }, toward: { column: 5, row: 5 }, size: 15 },
      10,
      10,
    );
    expect(key(diagonal)).toEqual(
      key([
        { column: 1, row: 1 },
        { column: 2, row: 2 },
      ]),
    );
  });

  it("puts a cube in front of its origin", () => {
    const cells = areaCells(
      { shape: "cube", origin: { column: 0, row: 2 }, toward: { column: 1, row: 2 }, size: 15 },
      10,
      5,
    );
    expect(key(cells)).toEqual(
      key([1, 2, 3].flatMap((column) => [1, 2, 3].map((row) => ({ column, row })))),
    );
  });

  it("stays inside the map, and leaves out a diagonal at √2 of a 5-foot sphere", () => {
    const cells = areaCells(
      { shape: "sphere", origin: { column: 0, row: 0 }, toward: { column: 0, row: 0 }, size: 5 },
      3,
      3,
    );
    expect(key(cells)).toEqual(
      key([
        { column: 0, row: 0 },
        { column: 1, row: 0 },
        { column: 0, row: 1 },
      ]),
    );
  });
});
