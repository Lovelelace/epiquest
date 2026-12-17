import { describe, expect, it } from "vitest";
import { placeEdges, removeEdges, resize, rowsForImage, setDoorOpen, wallAt } from "./draft";

const empty = { name: "Crypt", columns: 6, rows: 4, walls: [], backgroundImageId: null };
const edge = { orientation: "vertical", column: 2, row: 1 } as const;

describe("map draft", () => {
  it("places a wall, then a closed door in its place, then opens it", () => {
    const walled = placeEdges(empty, [edge], false);
    expect(wallAt(walled, edge)).toEqual(edge);
    const door = placeEdges(walled, [edge], true);
    expect(door.walls).toEqual([{ ...edge, door: { isOpen: false } }]);
    expect(wallAt(setDoorOpen(door, edge, true), edge)?.door).toEqual({ isOpen: true });
  });

  it("removes what is on an edge", () => {
    expect(removeEdges(placeEdges(empty, [edge], true), [edge]).walls).toEqual([]);
  });

  it("drops the walls that a smaller grid leaves outside or on its border", () => {
    const walled = placeEdges(empty, [edge, { orientation: "vertical", column: 5, row: 1 }], false);
    expect(resize(walled, 5, 4).walls).toEqual([edge]);
  });

  it("suggests the rows that keep the cells square over an image", () => {
    expect(rowsForImage(20, { width: 2000, height: 1500 })).toBe(15);
    expect(rowsForImage(3, { width: 3000, height: 10 })).toBe(1);
  });
});
