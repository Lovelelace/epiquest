import { describe, expect, it } from "vitest";
import { freeCellsNear, numberedNames } from "./placement";

const map = { name: "Test", columns: 4, rows: 3, walls: [] };
const tokenAt = (column: number, row: number) => ({ position: { column, row } });

describe("freeCellsNear", () => {
  it("starts on the chosen cell and fills the free cells around it", () => {
    const state = { map, tokens: [tokenAt(1, 1)] } as never;
    expect(freeCellsNear(state, { column: 1, row: 1 }, 3)).toEqual([
      { column: 0, row: 0 },
      { column: 1, row: 0 },
      { column: 2, row: 0 },
    ]);
    expect(freeCellsNear(state, { column: 3, row: 2 }, 1)).toEqual([{ column: 3, row: 2 }]);
  });

  it("returns fewer cells when the map is full", () => {
    const tokens = Array.from({ length: 11 }, (_, index) =>
      tokenAt(index % 4, Math.floor(index / 4)),
    );
    expect(freeCellsNear({ map, tokens } as never, { column: 0, row: 0 }, 3)).toEqual([
      { column: 3, row: 2 },
    ]);
  });
});

describe("numberedNames", () => {
  it("numbers after the creatures of the same name already on the table", () => {
    expect(numberedNames("Goblin", ["Goblin 1", "Goblin 4", "Goblin Boss", "Lyra"], 2)).toEqual([
      "Goblin 5",
      "Goblin 6",
    ]);
    expect(numberedNames("Orc (war chief)", [], 1)).toEqual(["Orc (war chief) 1"]);
  });
});
