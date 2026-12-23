import { MAX_ROLL_HISTORY, type SavedMap, type TableRoll } from "@epiquest/schemas";
import { describe, expect, it } from "vitest";
import { createDemoTableState } from "./demo-table.js";
import { applyCombatAction } from "./table-combat.js";
import {
  addTokens,
  appendRoll,
  moveToken,
  releaseCharacterTokens,
  removeToken,
  loadMap,
  setDoor,
  setFog,
  setHitPoints,
  setTokenVisibility,
  setWalls,
} from "./table-actions.js";

const state = createDemoTableState();
const goblin = state.tokens.find((token) => token.name === "Goblin Scout")!;
const chest = state.tokens.find((token) => token.kind === "object")!;
const MISSING_ID = "99999999-9999-4999-8999-999999999999";

function successState(result: ReturnType<typeof moveToken>) {
  if (!result.ok) throw new Error(`Action rejected: ${result.code}`);
  return result.state;
}

const roll = (index: number): TableRoll => ({
  id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
  label: `Roll ${index}`,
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
  author: { id: "demo-gm", name: "GM" },
  rolledAt: "2026-11-24T12:00:00.000Z",
});

describe("moveToken", () => {
  it("moves the token and increments the revision", () => {
    const next = successState(moveToken(state, goblin.id, { column: 5, row: 5 }));
    expect(next.tokens.find((token) => token.id === goblin.id)?.position).toEqual({
      column: 5,
      row: 5,
    });
    expect(next.revision).toBe(state.revision + 1);
  });

  it("does not modify the state it receives", () => {
    moveToken(state, goblin.id, { column: 5, row: 5 });
    expect(state.tokens.find((token) => token.id === goblin.id)?.position).toEqual({
      column: 4,
      row: 2,
    });
  });

  it("rejects a cell outside the map", () => {
    expect(moveToken(state, goblin.id, { column: state.map.columns, row: 0 })).toEqual({
      ok: false,
      code: "OUT_OF_MAP",
    });
  });

  it("rejects an unknown token", () => {
    expect(moveToken(state, MISSING_ID, { column: 0, row: 0 })).toEqual({
      ok: false,
      code: "TOKEN_NOT_FOUND",
    });
  });
});

describe("moveToken and walls", () => {
  const bare = { ...state, map: { ...state.map, walls: [] } };
  const walled = successState(
    setWalls(bare, [{ orientation: "vertical", column: 5, row: 2 }], true),
  );

  it("accepts a step with no wall", () => {
    expect(moveToken(bare, goblin.id, { column: 5, row: 2 }).ok).toBe(true);
  });

  it("rejects the same step through a wall", () => {
    expect(moveToken(walled, goblin.id, { column: 5, row: 2 })).toEqual({
      ok: false,
      code: "BLOCKED_BY_WALL",
    });
  });

  it("blocks steps through the demo ruins' walls, but not passing through the entrance", () => {
    // The goblin boss is at (9, 6), inside the ruins, closed except west of cell (8, 6).
    const chief = state.tokens.find((token) => token.name === "Goblin Boss")!;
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

  it("places a wall and increments the revision", () => {
    const next = successState(setWalls(state, [wall], true));
    expect(next.map.walls).toContainEqual(wall);
    expect(next.revision).toBe(state.revision + 1);
  });

  it("does not place the same wall twice", () => {
    const once = successState(setWalls(state, [wall, wall], true));
    const twice = successState(setWalls(once, [wall], true));
    expect(twice.map.walls.filter((candidate) => candidate.row === 4)).toHaveLength(1);
    expect(twice.map.walls).toHaveLength(state.map.walls.length + 1);
  });

  it("removes a wall", () => {
    const placed = successState(setWalls(state, [wall], true));
    expect(successState(setWalls(placed, [wall], false)).map.walls).not.toContainEqual(wall);
  });

  it("does not modify the state it receives", () => {
    const before = state.map.walls.length;
    setWalls(state, [wall], true);
    expect(state.map.walls).toHaveLength(before);
  });

  it("rejects a wall on the map edge, and the whole action with it", () => {
    const edge = { orientation: "vertical", column: 0, row: 1 } as const;
    expect(setWalls(state, [wall, edge], true)).toEqual({
      ok: false,
      code: "WALL_ON_MAP_EDGE",
    });
  });
});

describe("doors", () => {
  const edge = { orientation: "vertical", column: 5, row: 2 } as const;
  const bare = { ...state, map: { ...state.map, walls: [] } };
  const closed = successState(setWalls(bare, [{ ...edge, door: { isOpen: false } }], true));

  it("turns a plain wall into a closed door", () => {
    const walled = successState(setWalls(bare, [edge], true));
    const next = successState(setWalls(walled, [{ ...edge, door: { isOpen: false } }], true));
    expect(next.map.walls).toEqual([{ ...edge, door: { isOpen: false } }]);
  });

  it("lets a token through only once its door is open", () => {
    expect(moveToken(closed, goblin.id, { column: 5, row: 2 })).toEqual({
      ok: false,
      code: "BLOCKED_BY_WALL",
    });
    const open = successState(setDoor(closed, edge, true));
    expect(open.map.walls).toEqual([{ ...edge, door: { isOpen: true } }]);
    expect(open.revision).toBe(closed.revision + 1);
    expect(moveToken(open, goblin.id, { column: 5, row: 2 }).ok).toBe(true);
    const shut = successState(setDoor(open, edge, false));
    expect(moveToken(shut, goblin.id, { column: 5, row: 2 }).ok).toBe(false);
  });

  it("finds no door to open in a plain wall or an empty edge", () => {
    const walled = successState(setWalls(bare, [edge], true));
    expect(setDoor(walled, edge, true)).toEqual({ ok: false, code: "DOOR_NOT_FOUND" });
    expect(setDoor(bare, edge, true)).toEqual({ ok: false, code: "DOOR_NOT_FOUND" });
  });

  it("does not modify the state it receives", () => {
    setDoor(closed, edge, true);
    expect(closed.map.walls).toEqual([{ ...edge, door: { isOpen: false } }]);
  });
});

describe("loadMap", () => {
  const crypt: SavedMap = {
    id: "7a2d2c8f-4d2b-4e66-8a1f-2b3c4d5e6f70",
    campaignId: state.campaignId,
    name: "Crypt",
    columns: 5,
    rows: 4,
    walls: [{ orientation: "vertical", column: 2, row: 1, door: { isOpen: false } }],
    backgroundImageId: "8b3e3d9a-5e3c-4f77-9b2a-3c4d5e6f7081",
    createdAt: "2026-12-16T10:00:00.000Z",
    updatedAt: "2026-12-16T10:00:00.000Z",
  };

  it("places the library map and starts the fog and the areas over", () => {
    const next = successState(loadMap(state, crypt));
    expect(next.map).toEqual({
      name: "Crypt",
      columns: 5,
      rows: 4,
      walls: crypt.walls,
      sourceMapId: crypt.id,
      backgroundImageId: crypt.backgroundImageId,
    });
    expect(next.revealedCells).toEqual([]);
    expect(next.templates).toEqual([]);
    expect(next.revision).toBeGreaterThan(state.revision);
  });

  it("keeps the tokens that fit and takes the others off the table and out of the combat", () => {
    const inCombat = successState(
      applyCombatAction(state, { type: "add", tokenIds: state.tokens.map((token) => token.id) }),
    );
    const next = successState(loadMap(inCombat, crypt));
    const fits = state.tokens.filter(
      (token) => token.position.column < 5 && token.position.row < 4,
    );
    expect(next.tokens.map((token) => token.id)).toEqual(fits.map((token) => token.id));
    expect(next.combat?.combatants.map((combatant) => combatant.tokenId)).toEqual(
      fits.map((token) => token.id),
    );
  });

  it("does not share its walls with the library map", () => {
    const next = successState(loadMap(state, crypt));
    expect(next.map.walls[0]).not.toBe(crypt.walls[0]);
  });
});

describe("setTokenVisibility", () => {
  it("hides a token from players", () => {
    const next = successState(setTokenVisibility(state, goblin.id, false));
    expect(next.tokens.find((token) => token.id === goblin.id)?.isVisibleToPlayers).toBe(false);
  });
});

describe("setHitPoints", () => {
  it("sets the current HP", () => {
    const next = successState(setHitPoints(state, goblin.id, 2));
    expect(next.tokens.find((token) => token.id === goblin.id)?.hitPoints).toEqual({
      current: 2,
      maximum: 7,
    });
  });

  it("rejects HP above the maximum instead of correcting it", () => {
    expect(setHitPoints(state, goblin.id, 8)).toEqual({
      ok: false,
      code: "HIT_POINTS_ABOVE_MAXIMUM",
    });
  });

  it("rejects a token without HP", () => {
    expect(setHitPoints(state, chest.id, 1)).toEqual({ ok: false, code: "NO_HIT_POINTS" });
  });
});

describe("setFog", () => {
  it("reveals cells without creating duplicates", () => {
    const cells = [
      { column: 10, row: 8 },
      { column: 10, row: 8 },
      { column: 0, row: 0 },
    ];
    const next = successState(setFog(state, cells, true));
    expect(next.revealedCells).toHaveLength(state.revealedCells.length + 1);
  });

  it("covers cells", () => {
    const next = successState(setFog(state, [{ column: 0, row: 0 }], false));
    expect(next.revealedCells).not.toContainEqual({ column: 0, row: 0 });
    expect(next.revealedCells).toHaveLength(state.revealedCells.length - 1);
  });

  it("rejects the whole action if a cell is outside the map", () => {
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
  it(`keeps only the ${MAX_ROLL_HISTORY} most recent rolls`, () => {
    let current = state;
    for (let index = 0; index <= MAX_ROLL_HISTORY; index++)
      current = successState(appendRoll(current, roll(index)));
    expect(current.rolls).toHaveLength(MAX_ROLL_HISTORY);
    expect(current.rolls[0]?.label).toBe("Roll 1");
    expect(current.rolls.at(-1)?.label).toBe(`Roll ${MAX_ROLL_HISTORY}`);
  });
});

describe("placing and removing tokens", () => {
  const orc = {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Orc 1",
    kind: "creature" as const,
    position: { column: 5, row: 5 },
    isVisibleToPlayers: false,
    hitPoints: { current: 15, maximum: 15 },
    gmNotes: "",
    monster: "orc",
    initiativeBonus: 1,
    characterId: null,
    armorClass: 13,
    attacks: [],
    saves: null,
    conditions: [],
    conditionRounds: [],
    ownerId: null,
    speed: 30,
    movementUsed: 0,
    extraMovement: 0,
  };

  it("places new tokens", () => {
    const placed = successState(addTokens(state, [orc]));
    expect(placed.tokens.at(-1)).toEqual(orc);
    expect(placed.revision).toBe(state.revision + 1);
  });

  it("refuses a token outside the map", () => {
    expect(addTokens(state, [{ ...orc, position: { column: 50, row: 0 } }])).toMatchObject({
      code: "OUT_OF_MAP",
    });
  });

  it("removes a token from the map and from the combat, passing the turn on", () => {
    let fight = successState(
      applyCombatAction(state, { type: "add", tokenIds: [goblin.id, state.tokens[0]!.id] }),
    );
    fight = successState(
      applyCombatAction(fight, { type: "set-initiative", tokenId: goblin.id, initiative: 20 }),
    );
    fight = successState(
      applyCombatAction(fight, {
        type: "set-initiative",
        tokenId: state.tokens[0]!.id,
        initiative: 5,
      }),
    );
    fight = successState(applyCombatAction(fight, { type: "start" }));
    const after = successState(removeToken(fight, goblin.id));
    expect(after.tokens.some((token) => token.id === goblin.id)).toBe(false);
    expect(after.combat?.combatants).toHaveLength(1);
    expect(after.combat?.currentTokenId).toBe(state.tokens[0]!.id);
    expect(removeToken(state, MISSING_ID)).toMatchObject({ code: "TOKEN_NOT_FOUND" });
  });
});

describe("releaseCharacterTokens", () => {
  const ELARA = "11111111-1111-4111-8111-111111111111";
  const withTokens = () => {
    const demo = createDemoTableState();
    const [first, second, ...rest] = demo.tokens;
    if (first === undefined || second === undefined) throw new Error("The demo needs two tokens");
    return {
      ...demo,
      tokens: [
        { ...first, characterId: ELARA, ownerId: "lea" },
        { ...second, characterId: null, ownerId: "tom" },
        ...rest,
      ],
    };
  };

  it("gives back to nobody a character token whose character left the game", () => {
    const state = withTokens();
    const next = releaseCharacterTokens(state, new Set());
    expect(next?.tokens[0]?.ownerId).toBeNull();
    expect(next?.tokens[1]?.ownerId).toBe("tom");
    expect(next?.revision).toBe(state.revision + 1);
  });

  it("changes nothing while the character is still in the game", () => {
    expect(releaseCharacterTokens(withTokens(), new Set([ELARA]))).toBeNull();
  });
});
