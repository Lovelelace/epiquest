import { MAX_ROLL_HISTORY, type TableRoll } from "@epiquest/schemas";
import { describe, expect, it } from "vitest";
import { createDemoTableState } from "./demo-table.js";
import {
  appendRoll,
  moveToken,
  setFog,
  setHitPoints,
  setTokenVisibility,
  setWalls,
} from "./table-actions.js";

const state = createDemoTableState();
const goblin = state.tokens.find((token) => token.name === "Gobelin éclaireur")!;
const chest = state.tokens.find((token) => token.kind === "object")!;
const MISSING_ID = "99999999-9999-4999-8999-999999999999";

function successState(result: ReturnType<typeof moveToken>) {
  if (!result.ok) throw new Error(`Action refusée : ${result.code}`);
  return result.state;
}

const roll = (index: number): TableRoll => ({
  id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
  label: `Jet ${index}`,
  expression: "1d20",
  total: 10,
  groups: [
    {
      count: 1,
      sides: 20,
      rolls: [10],
      rerolledFrom: [null],
      kept: [true],
      subtotal: 10,
      span: { start: 0, end: 4 },
    },
  ],
  detail: "1d20 [10] = 10",
  visibility: "public",
  author: { id: "demo-gm", name: "MJ" },
  rolledAt: "2026-11-24T12:00:00.000Z",
});

describe("moveToken", () => {
  it("déplace le jeton et augmente la révision", () => {
    const next = successState(moveToken(state, goblin.id, { column: 5, row: 5 }));
    expect(next.tokens.find((token) => token.id === goblin.id)?.position).toEqual({
      column: 5,
      row: 5,
    });
    expect(next.revision).toBe(state.revision + 1);
  });

  it("ne modifie pas l'état reçu", () => {
    moveToken(state, goblin.id, { column: 5, row: 5 });
    expect(state.tokens.find((token) => token.id === goblin.id)?.position).toEqual({
      column: 4,
      row: 2,
    });
  });

  it("refuse une case hors de la carte", () => {
    expect(moveToken(state, goblin.id, { column: state.map.columns, row: 0 })).toEqual({
      ok: false,
      code: "OUT_OF_MAP",
    });
  });

  it("refuse un jeton inconnu", () => {
    expect(moveToken(state, MISSING_ID, { column: 0, row: 0 })).toEqual({
      ok: false,
      code: "TOKEN_NOT_FOUND",
    });
  });
});

describe("moveToken et les murs", () => {
  const bare = { ...state, map: { ...state.map, walls: [] } };
  const walled = successState(
    setWalls(bare, [{ orientation: "vertical", column: 5, row: 2 }], true),
  );

  it("accepte un pas sans mur", () => {
    expect(moveToken(bare, goblin.id, { column: 5, row: 2 }).ok).toBe(true);
  });

  it("refuse le même pas à travers un mur", () => {
    expect(moveToken(walled, goblin.id, { column: 5, row: 2 })).toEqual({
      ok: false,
      code: "BLOCKED_BY_WALL",
    });
  });

  it("bloque les pas à travers les murs des ruines de la démo, pas le passage par l'entrée", () => {
    // Le chef gobelin est en (9, 6), dans les ruines fermées sauf à l'ouest de la case (8, 6).
    const chief = state.tokens.find((token) => token.name === "Chef gobelin")!;
    expect(moveToken(state, chief.id, { column: 11, row: 6 })).toEqual(
      expect.objectContaining({ ok: true }),
    );
    const inside = successState(moveToken(state, chief.id, { column: 10, row: 6 }));
    expect(moveToken(inside, chief.id, { column: 11, row: 6 })).toEqual({
      ok: false,
      code: "BLOCKED_BY_WALL",
    });
    expect(moveToken(state, chief.id, { column: 9, row: 4 }).ok).toBe(true);
  });
});

describe("setWalls", () => {
  const wall = { orientation: "horizontal", column: 2, row: 4 } as const;

  it("pose un mur et augmente la révision", () => {
    const next = successState(setWalls(state, [wall], true));
    expect(next.map.walls).toContainEqual(wall);
    expect(next.revision).toBe(state.revision + 1);
  });

  it("ne pose pas deux fois le même mur", () => {
    const once = successState(setWalls(state, [wall, wall], true));
    const twice = successState(setWalls(once, [wall], true));
    expect(twice.map.walls.filter((candidate) => candidate.row === 4)).toHaveLength(1);
    expect(twice.map.walls).toHaveLength(state.map.walls.length + 1);
  });

  it("retire un mur", () => {
    const placed = successState(setWalls(state, [wall], true));
    expect(successState(setWalls(placed, [wall], false)).map.walls).not.toContainEqual(wall);
  });

  it("ne modifie pas l'état reçu", () => {
    const before = state.map.walls.length;
    setWalls(state, [wall], true);
    expect(state.map.walls).toHaveLength(before);
  });

  it("refuse un mur sur le pourtour de la carte, et toute l'action avec lui", () => {
    const edge = { orientation: "vertical", column: 0, row: 1 } as const;
    expect(setWalls(state, [wall, edge], true)).toEqual({
      ok: false,
      code: "WALL_ON_MAP_EDGE",
    });
  });
});

describe("setTokenVisibility", () => {
  it("cache un jeton aux joueurs", () => {
    const next = successState(setTokenVisibility(state, goblin.id, false));
    expect(next.tokens.find((token) => token.id === goblin.id)?.isVisibleToPlayers).toBe(false);
  });
});

describe("setHitPoints", () => {
  it("fixe les PV actuels", () => {
    const next = successState(setHitPoints(state, goblin.id, 2));
    expect(next.tokens.find((token) => token.id === goblin.id)?.hitPoints).toEqual({
      current: 2,
      maximum: 7,
    });
  });

  it("refuse des PV au-dessus du maximum au lieu de les corriger", () => {
    expect(setHitPoints(state, goblin.id, 8)).toEqual({
      ok: false,
      code: "HIT_POINTS_ABOVE_MAXIMUM",
    });
  });

  it("refuse un jeton sans PV", () => {
    expect(setHitPoints(state, chest.id, 1)).toEqual({ ok: false, code: "NO_HIT_POINTS" });
  });
});

describe("setFog", () => {
  it("révèle des cases sans créer de doublon", () => {
    const cells = [
      { column: 10, row: 8 },
      { column: 10, row: 8 },
      { column: 0, row: 0 },
    ];
    const next = successState(setFog(state, cells, true));
    expect(next.revealedCells).toHaveLength(state.revealedCells.length + 1);
  });

  it("recouvre des cases", () => {
    const next = successState(setFog(state, [{ column: 0, row: 0 }], false));
    expect(next.revealedCells).not.toContainEqual({ column: 0, row: 0 });
    expect(next.revealedCells).toHaveLength(state.revealedCells.length - 1);
  });

  it("refuse toute l'action si une case sort de la carte", () => {
    expect(
      setFog(
        state,
        [
          { column: 0, row: 0 },
          { column: 0, row: state.map.rows },
        ],
        true,
      ),
    ).toEqual({
      ok: false,
      code: "OUT_OF_MAP",
    });
  });
});

describe("appendRoll", () => {
  it(`ne garde que les ${MAX_ROLL_HISTORY} jets les plus récents`, () => {
    let current = state;
    for (let index = 0; index <= MAX_ROLL_HISTORY; index++)
      current = successState(appendRoll(current, roll(index)));
    expect(current.rolls).toHaveLength(MAX_ROLL_HISTORY);
    expect(current.rolls[0]?.label).toBe("Jet 1");
    expect(current.rolls.at(-1)?.label).toBe(`Jet ${MAX_ROLL_HISTORY}`);
  });
});
