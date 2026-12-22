import { wallOnSide } from "@epiquest/rules";
import { playerTableViewSchema, tableStateSchema, type TableState } from "@epiquest/schemas";
import { describe, expect, it } from "vitest";
import { DEMO_USERS } from "./campaign-membership.js";
import { createDemoTableState } from "./demo-table.js";
import { projectForPlayers } from "./project-for-players.js";
import {
  dash,
  moveOwnToken,
  movementLeft,
  newRound,
  setTokenOwner,
  setTokenSpeed,
  type ActionResult,
} from "./table-actions.js";
import { applyCombatAction } from "./table-combat.js";

const PLAYER = DEMO_USERS.firstPlayer;
const OTHER = DEMO_USERS.secondPlayer;

function ok(result: ActionResult): TableState {
  if (!result.ok) throw new Error(`Action rejected: ${result.code}`);
  return result.state;
}

const demo = createDemoTableState();
const lyra = demo.tokens.find((token) => token.name === "Lyra")!;
const brann = demo.tokens.find((token) => token.name === "Brann")!;
const goblin = demo.tokens.find((token) => token.name === "Goblin Scout")!;
const byId = (state: TableState, id: string) => state.tokens.find((token) => token.id === id)!;

/** The demo without walls nor fog: Lyra, Player 1's, at (1,1) with 30 ft (6 cells). */
const open: TableState = {
  ...demo,
  map: { ...demo.map, walls: [] },
  revealedCells: Array.from({ length: demo.map.columns * demo.map.rows }, (_, index) => ({
    column: index % demo.map.columns,
    row: Math.floor(index / demo.map.columns),
  })),
};

describe("moveOwnToken", () => {
  it("moves the owner's token and counts the cells, diagonals at 5 ft", () => {
    const state = ok(moveOwnToken(open, lyra.id, { column: 4, row: 4 }, PLAYER));
    expect(byId(state, lyra.id)).toMatchObject({
      position: { column: 4, row: 4 },
      movementUsed: 15,
    });
    expect(state.revision).toBe(open.revision + 1);
  });

  it("refuses someone else's token, and the GM's", () => {
    for (const [tokenId, userId] of [
      [lyra.id, OTHER],
      [goblin.id, PLAYER],
    ] as const)
      expect(moveOwnToken(open, tokenId, { column: 2, row: 1 }, userId)).toMatchObject({
        ok: false,
        code: "NOT_YOUR_TOKEN",
      });
  });

  it("stops at the movement left, until it is given back", () => {
    const halfway = ok(moveOwnToken(open, lyra.id, { column: 5, row: 1 }, PLAYER));
    expect(moveOwnToken(halfway, lyra.id, { column: 8, row: 1 }, PLAYER)).toMatchObject({
      ok: false,
      code: "NOT_ENOUGH_MOVEMENT",
    });
    const end = ok(moveOwnToken(halfway, lyra.id, { column: 7, row: 1 }, PLAYER));
    expect(movementLeft(byId(end, lyra.id))).toBe(0);
    const fresh = ok(newRound(end));
    expect(fresh.tokens.every((token) => token.movementUsed === 0)).toBe(true);
    ok(moveOwnToken(fresh, lyra.id, { column: 8, row: 1 }, PLAYER));
  });

  it("goes around walls, and is refused behind a closed door", () => {
    const fence = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((row) => wallOnSide({ column: 2, row }, "east"));
    const closed: TableState = { ...open, map: { ...open.map, walls: fence } };
    expect(moveOwnToken(closed, lyra.id, { column: 3, row: 1 }, PLAYER)).toMatchObject({
      ok: false,
      code: "BLOCKED_BY_WALL",
    });
    const door = { ...fence[1]!, door: { isOpen: true } };
    const opened: TableState = {
      ...open,
      map: { ...open.map, walls: fence.map((wall, row) => (row === 1 ? door : wall)) },
    };
    ok(moveOwnToken(opened, lyra.id, { column: 3, row: 1 }, PLAYER));
  });

  it("refuses a cell outside the map", () => {
    expect(moveOwnToken(open, lyra.id, { column: 12, row: 1 }, PLAYER)).toMatchObject({
      ok: false,
      code: "OUT_OF_MAP",
    });
  });
});

describe("moveOwnToken in the fog", () => {
  /** Lyra's surroundings revealed: columns 0 to 3 of rows 0 to 3. */
  const revealed = [0, 1, 2, 3].flatMap((row) => [0, 1, 2, 3].map((column) => ({ column, row })));
  const foggy: TableState = { ...open, revealedCells: revealed };

  it("refuses a cell in the fog, whatever lies there", () => {
    expect(moveOwnToken(foggy, lyra.id, { column: 5, row: 1 }, PLAYER)).toMatchObject({
      ok: false,
      code: "CELL_IN_FOG",
    });
  });

  it("answers the same with or without walls hidden in the fog", () => {
    // A ring of walls in the fog around (6,6): it must change no answer about revealed cells.
    const hidden = (["north", "south", "east", "west"] as const).map((side) =>
      wallOnSide({ column: 6, row: 6 }, side),
    );
    const withHidden: TableState = { ...foggy, map: { ...foggy.map, walls: hidden } };
    for (const target of [
      { column: 3, row: 3 },
      { column: 6, row: 6 },
      { column: 4, row: 0 },
    ]) {
      const plain = moveOwnToken(foggy, lyra.id, target, PLAYER);
      const walled = moveOwnToken(withHidden, lyra.id, target, PLAYER);
      expect(walled.ok).toBe(plain.ok);
      if (!plain.ok && !walled.ok) expect(walled.code).toBe(plain.code);
    }
  });

  it("walks around the fog, not through it", () => {
    // Only row 1 and column 3 revealed: an L-shaped corridor from (1,1) to (3,3).
    const corridor: TableState = {
      ...open,
      revealedCells: [
        { column: 1, row: 1 },
        { column: 2, row: 1 },
        { column: 3, row: 1 },
        { column: 3, row: 2 },
        { column: 3, row: 3 },
      ],
    };
    const state = ok(moveOwnToken(corridor, lyra.id, { column: 3, row: 3 }, PLAYER));
    // Two steps east, two south: the diagonal through the fog does not count.
    expect(byId(state, lyra.id).movementUsed).toBe(20);
  });

  it("lets a token given in the fog step out onto revealed cells", () => {
    const lost: TableState = {
      ...foggy,
      tokens: foggy.tokens.map((token) =>
        token.id === lyra.id ? { ...token, position: { column: 4, row: 1 } } : token,
      ),
    };
    ok(moveOwnToken(lost, lyra.id, { column: 3, row: 1 }, PLAYER));
  });
});

describe("tokens that cannot move", () => {
  const withLyra = (changes: Partial<TableState["tokens"][number]>): TableState => ({
    ...open,
    tokens: open.tokens.map((token) => (token.id === lyra.id ? { ...token, ...changes } : token)),
  });

  it("refuses a grappled, restrained, paralyzed, petrified, stunned or unconscious token", () => {
    for (const condition of [
      "grappled",
      "restrained",
      "paralyzed",
      "petrified",
      "stunned",
      "unconscious",
    ] as const) {
      const state = withLyra({ conditions: [condition] });
      expect(moveOwnToken(state, lyra.id, { column: 2, row: 1 }, PLAYER)).toMatchObject({
        ok: false,
        code: "TOKEN_CANNOT_MOVE",
      });
      expect(movementLeft(byId(state, lyra.id))).toBe(0);
    }
  });

  it("refuses a token at 0 HP, and shows its owner no movement left", () => {
    const state = withLyra({ hitPoints: { current: 0, maximum: 12 } });
    expect(moveOwnToken(state, lyra.id, { column: 2, row: 1 }, PLAYER)).toMatchObject({
      ok: false,
      code: "TOKEN_CANNOT_MOVE",
    });
    const seen = projectForPlayers(state, PLAYER).tokens.find((token) => token.id === lyra.id);
    expect(seen?.movement).toEqual({ speed: 30, left: 0 });
  });

  it("still lets a prone or incapacitated token move", () => {
    ok(
      moveOwnToken(
        withLyra({ conditions: ["prone", "incapacitated"] }),
        lyra.id,
        { column: 2, row: 1 },
        PLAYER,
      ),
    );
  });
});

describe("GM movement actions", () => {
  it("gives a token, changes its speed, and gives one token its movement back", () => {
    let state = ok(setTokenOwner(open, goblin.id, OTHER));
    state = ok(setTokenSpeed(state, goblin.id, 60));
    const { column, row } = goblin.position;
    state = ok(moveOwnToken(state, goblin.id, { column: column + 3, row }, OTHER));
    state = ok(moveOwnToken(state, lyra.id, { column: 2, row: 1 }, PLAYER));
    state = ok(newRound(state, goblin.id));
    expect(byId(state, goblin.id)).toMatchObject({ ownerId: OTHER, speed: 60, movementUsed: 0 });
    expect(byId(state, lyra.id).movementUsed).toBe(5);
    expect(byId(ok(setTokenOwner(state, goblin.id, null)), goblin.id).ownerId).toBeNull();
  });

  it("adds the token's speed with each Dash, until the movement is given back", () => {
    let state = ok(moveOwnToken(open, lyra.id, { column: 7, row: 1 }, PLAYER));
    expect(movementLeft(byId(state, lyra.id))).toBe(0);
    state = ok(dash(state, lyra.id));
    expect(movementLeft(byId(state, lyra.id))).toBe(30);
    ok(moveOwnToken(state, lyra.id, { column: 11, row: 1 }, PLAYER));
    state = ok(newRound(state));
    expect(byId(state, lyra.id)).toMatchObject({ movementUsed: 0, extraMovement: 0 });
  });
});

describe("combat turns", () => {
  /** Lyra (initiative 15), then Brann (10), both having walked already. */
  function fight(): TableState {
    let state = ok(moveOwnToken(open, lyra.id, { column: 3, row: 1 }, PLAYER));
    state = ok(moveOwnToken(state, brann.id, { column: 3, row: 3 }, OTHER));
    state = ok(applyCombatAction(state, { type: "add", tokenIds: [lyra.id, brann.id] }));
    state = ok(
      applyCombatAction(state, { type: "set-initiative", tokenId: lyra.id, initiative: 15 }),
    );
    return ok(
      applyCombatAction(state, { type: "set-initiative", tokenId: brann.id, initiative: 10 }),
    );
  }

  it("gives a token its movement back at the start of its turn only", () => {
    let state = ok(applyCombatAction(fight(), { type: "start" }));
    expect(byId(state, lyra.id).movementUsed).toBe(0);
    expect(byId(state, brann.id).movementUsed).toBe(5);
    state = ok(moveOwnToken(state, lyra.id, { column: 5, row: 1 }, PLAYER));
    state = ok(applyCombatAction(state, { type: "next" }));
    expect(byId(state, brann.id).movementUsed).toBe(0);
    expect(byId(state, lyra.id).movementUsed).toBe(10);
  });

  it("leaves the movement as it was when the GM goes back a turn", () => {
    let state = ok(applyCombatAction(fight(), { type: "start" }));
    state = ok(applyCombatAction(state, { type: "next" }));
    state = ok(moveOwnToken(state, brann.id, { column: 3, row: 5 }, OTHER));
    state = ok(applyCombatAction(state, { type: "previous" }));
    expect(byId(state, brann.id).movementUsed).toBe(10);
  });
});

describe("projectForPlayers, with owners", () => {
  /** The goblin, hidden and in the fog, given to Player 1. */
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
    expect(view.tokens.find((token) => token.id === goblin.id)).toMatchObject({
      isMine: true,
      health: { type: "exact" },
      movement: { speed: 30, left: 30 },
    });
  });

  it("shows it to nobody else, and never says whose a token is", () => {
    for (const viewer of [OTHER, undefined]) {
      const view = projectForPlayers(secretPet, viewer);
      expect(view.tokens.find((token) => token.id === goblin.id)).toBeUndefined();
      expect(JSON.stringify(view)).not.toContain(PLAYER);
    }
    const seenByOther = projectForPlayers(secretPet, OTHER).tokens;
    expect(seenByOther.find((t) => t.id === brann.id)).toMatchObject({
      isMine: true,
      movement: { speed: 25, left: 25 },
    });
    expect(seenByOther.find((t) => t.id === lyra.id)).toMatchObject({
      isMine: false,
      movement: null,
    });
  });

  it("lists its owner's hidden token in the combat they see", () => {
    let state = ok(applyCombatAction(secretPet, { type: "add", tokenIds: [goblin.id] }));
    state = ok(
      applyCombatAction(state, { type: "set-initiative", tokenId: goblin.id, initiative: 9 }),
    );
    state = ok(applyCombatAction(state, { type: "start" }));
    expect(projectForPlayers(state, PLAYER).combat).toMatchObject({
      currentTokenId: goblin.id,
      combatants: [{ tokenId: goblin.id }],
    });
    expect(projectForPlayers(state, OTHER).combat).toMatchObject({
      currentTokenId: null,
      combatants: [],
    });
  });
});

describe("tables saved before owners", () => {
  it("still read, with no owner, 30 ft and full movement", () => {
    const old = JSON.parse(JSON.stringify(demo)) as { tokens: Record<string, unknown>[] };
    for (const token of old.tokens) {
      delete token.ownerId;
      delete token.speed;
      delete token.movementUsed;
      delete token.extraMovement;
    }
    expect(tableStateSchema.parse(old).tokens[0]).toMatchObject({
      ownerId: null,
      speed: 30,
      movementUsed: 0,
      extraMovement: 0,
    });
  });
});
