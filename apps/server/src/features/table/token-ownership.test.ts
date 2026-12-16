import { wallOnSide } from "@epiquest/rules";
import {
  MAX_TOKENS,
  playerTableViewSchema,
  tableStateSchema,
  type TableState,
} from "@epiquest/schemas";
import { describe, expect, it } from "vitest";
import { DEMO_USERS } from "./campaign-membership.js";
import { createDemoTableState } from "./demo-table.js";
import { projectForPlayers } from "./project-for-players.js";
import {
  createToken,
  moveOwnToken,
  newRound,
  setTokenOwner,
  setTokenSpeed,
  type ActionResult,
} from "./table-actions.js";

const PLAYER = DEMO_USERS.firstPlayer;
const OTHER = DEMO_USERS.secondPlayer;
const NEW_ID = "77777777-7777-4777-8777-777777777777";

function ok(result: ActionResult): TableState {
  if (!result.ok) throw new Error(`Action rejected: ${result.code}`);
  return result.state;
}

const demo = createDemoTableState();
const lyra = demo.tokens.find((token) => token.name === "Lyra")!;
const goblin = demo.tokens.find((token) => token.name === "Goblin Scout")!;

/** Lyra, Player 1's, alone on an open 12 × 9 map, at (1,1), 30 ft (6 cells) of speed. */
const open: TableState = { ...demo, map: { ...demo.map, walls: [] } };

describe("moveOwnToken", () => {
  it("moves the owner's token and counts the cells, diagonals at 5 ft", () => {
    const state = ok(moveOwnToken(open, lyra.id, { column: 4, row: 4 }, PLAYER));
    const moved = state.tokens.find((token) => token.id === lyra.id)!;
    expect(moved.position).toEqual({ column: 4, row: 4 });
    expect(moved.movementUsed).toBe(15);
    expect(state.revision).toBe(open.revision + 1);
  });

  it("refuses someone else's token", () => {
    expect(moveOwnToken(open, lyra.id, { column: 2, row: 1 }, OTHER)).toMatchObject({
      ok: false,
      code: "NOT_YOUR_TOKEN",
    });
    expect(moveOwnToken(open, goblin.id, { column: 2, row: 1 }, PLAYER)).toMatchObject({
      ok: false,
      code: "NOT_YOUR_TOKEN",
    });
  });

  it("stops at the speed left this round, until a new round", () => {
    const halfway = ok(moveOwnToken(open, lyra.id, { column: 5, row: 1 }, PLAYER));
    expect(moveOwnToken(halfway, lyra.id, { column: 8, row: 1 }, PLAYER)).toMatchObject({
      ok: false,
      code: "NOT_ENOUGH_MOVEMENT",
    });
    const end = ok(moveOwnToken(halfway, lyra.id, { column: 7, row: 1 }, PLAYER));
    expect(end.tokens.find((token) => token.id === lyra.id)?.movementUsed).toBe(30);
    const fresh = ok(newRound(end));
    expect(fresh.tokens.every((token) => token.movementUsed === 0)).toBe(true);
    ok(moveOwnToken(fresh, lyra.id, { column: 8, row: 1 }, PLAYER));
  });

  it("goes around walls, and is refused behind a closed one", () => {
    const fenced: TableState = {
      ...open,
      map: {
        ...open.map,
        walls: [0, 1, 2, 3, 4, 5, 6, 7, 8].map((row) => wallOnSide({ column: 2, row }, "east")),
      },
    };
    expect(moveOwnToken(fenced, lyra.id, { column: 3, row: 1 }, PLAYER)).toMatchObject({
      ok: false,
      code: "BLOCKED_BY_WALL",
    });
  });

  it("refuses a cell outside the map", () => {
    expect(moveOwnToken(open, lyra.id, { column: 12, row: 1 }, PLAYER)).toMatchObject({
      ok: false,
      code: "OUT_OF_MAP",
    });
  });
});

describe("GM token actions", () => {
  it("creates a token unharmed, with its owner and full movement", () => {
    const state = ok(
      createToken(open, {
        id: NEW_ID,
        name: "Wolf companion",
        kind: "creature",
        position: { column: 2, row: 2 },
        hitPointsMaximum: 11,
        speed: 40,
        isVisibleToPlayers: false,
        ownerId: PLAYER,
      }),
    );
    expect(state.tokens.at(-1)).toEqual({
      id: NEW_ID,
      name: "Wolf companion",
      kind: "creature",
      position: { column: 2, row: 2 },
      isVisibleToPlayers: false,
      hitPoints: { current: 11, maximum: 11 },
      gmNotes: "",
      ownerId: PLAYER,
      speed: 40,
      movementUsed: 0,
    });
    expect(tableStateSchema.safeParse(state).success).toBe(true);
  });

  it("refuses a token outside the map, or one too many", () => {
    const token = {
      id: NEW_ID,
      name: "Crate",
      kind: "object" as const,
      position: { column: 40, row: 0 },
      hitPointsMaximum: null,
      speed: 0,
      isVisibleToPlayers: true,
      ownerId: null,
    };
    expect(createToken(open, token)).toMatchObject({ ok: false, code: "OUT_OF_MAP" });
    const full: TableState = {
      ...open,
      tokens: Array.from({ length: MAX_TOKENS }, () => lyra),
    };
    expect(createToken(full, { ...token, position: { column: 0, row: 0 } })).toMatchObject({
      ok: false,
      code: "TOO_MANY_TOKENS",
    });
  });

  it("gives a token, changes its speed, and gives one token its movement back", () => {
    let state = ok(setTokenOwner(open, goblin.id, OTHER));
    state = ok(setTokenSpeed(state, goblin.id, 60));
    state = ok(
      moveOwnToken(
        state,
        goblin.id,
        { column: goblin.position.column + 3, row: goblin.position.row },
        OTHER,
      ),
    );
    state = ok(moveOwnToken(state, lyra.id, { column: 2, row: 1 }, PLAYER));
    state = ok(newRound(state, goblin.id));
    const byId = (id: string) => state.tokens.find((token) => token.id === id)!;
    expect(byId(goblin.id)).toMatchObject({ ownerId: OTHER, speed: 60, movementUsed: 0 });
    expect(byId(lyra.id).movementUsed).toBe(5);
    expect(
      ok(setTokenOwner(state, goblin.id, null)).tokens.find((t) => t.id === goblin.id)?.ownerId,
    ).toBeNull();
  });
});

describe("projectForPlayers, with owners", () => {
  /** The goblin, a creature, hidden and in the fog, given to Player 1. */
  const secretPet: TableState = {
    ...demo,
    tokens: demo.tokens.map((token) =>
      token.id === goblin.id
        ? { ...token, ownerId: PLAYER, isVisibleToPlayers: false, position: { column: 11, row: 8 } }
        : token,
    ),
  };

  it("always shows its owner their token, with exact HP and movement left", () => {
    const view = projectForPlayers(secretPet, PLAYER);
    expect(playerTableViewSchema.safeParse(view).success).toBe(true);
    const pet = view.tokens.find((token) => token.id === goblin.id);
    expect(pet).toMatchObject({
      isMine: true,
      health: { type: "exact" },
      movement: { speed: 30, used: 0 },
    });
  });

  it("shows it to nobody else, and never says whose a token is", () => {
    for (const viewer of [OTHER, undefined]) {
      const view = projectForPlayers(secretPet, viewer);
      expect(view.tokens.find((token) => token.id === goblin.id)).toBeUndefined();
      expect(view.tokens.every((token) => !token.isMine || viewer === OTHER)).toBe(true);
      expect(JSON.stringify(view)).not.toContain(PLAYER);
    }
    const brann = projectForPlayers(secretPet, OTHER).tokens.find((t) => t.name === "Brann");
    expect(brann).toMatchObject({ isMine: true, movement: { speed: 25, used: 0 } });
    const lyraSeenByOther = projectForPlayers(secretPet, OTHER).tokens.find(
      (t) => t.name === "Lyra",
    );
    expect(lyraSeenByOther).toMatchObject({ isMine: false, movement: null });
  });
});

describe("saved tables from before owners", () => {
  it("still read, with no owner, 30 ft and full movement", () => {
    const old = JSON.parse(JSON.stringify(demo)) as { tokens: Record<string, unknown>[] };
    for (const token of old.tokens) {
      delete token.ownerId;
      delete token.speed;
      delete token.movementUsed;
    }
    const read = tableStateSchema.parse(old);
    expect(read.tokens[0]).toMatchObject({ ownerId: null, speed: 30, movementUsed: 0 });
  });
});
