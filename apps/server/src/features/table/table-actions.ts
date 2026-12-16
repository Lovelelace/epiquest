import {
  FEET_PER_CELL,
  isInteriorWall,
  isMoveBlocked,
  movementCost,
  wallKey,
} from "@epiquest/rules";
import {
  MAX_ROLL_HISTORY,
  MAX_TOKENS,
  type GridPosition,
  type TableErrorCode,
  type TableRoll,
  type TableState,
  type TableToken,
  type Wall,
} from "@epiquest/schemas";

/** Result of an action: the new state, or a stable error code (CODE-16). */
/** `message` replaces the code's default message when the action can say something better. */
export type ActionResult =
  { ok: true; state: TableState } | { ok: false; code: TableErrorCode; message?: string };

/*
 * GM actions on the table, as pure functions (ARCH-08): they never modify the state they
 * receive and return a new state whose revision has increased by one.
 */

export function moveToken(
  state: TableState,
  tokenId: string,
  position: GridPosition,
): ActionResult {
  if (!isInsideMap(state, position)) return { ok: false, code: "OUT_OF_MAP" };
  return updateToken(state, tokenId, (token) => {
    if (isMoveBlocked(state.map.walls, state.map, token.position, position)) {
      return { ok: false, code: "BLOCKED_BY_WALL" };
    }
    return { ok: true, token: { ...token, position } };
  });
}

/**
 * Its owner moves a token: walls block, and the shortest way there (5e: every cell 5 ft, diagonals
 * included) must fit in what is left of its speed this round. The GM's own moves (`moveToken`)
 * are free.
 */
export function moveOwnToken(
  state: TableState,
  tokenId: string,
  position: GridPosition,
  userId: string,
): ActionResult {
  if (!isInsideMap(state, position)) return { ok: false, code: "OUT_OF_MAP" };
  return updateToken(state, tokenId, (token) => {
    if (token.ownerId !== userId) return { ok: false, code: "NOT_YOUR_TOKEN" };
    const leftCells = Math.floor((token.speed - token.movementUsed) / FEET_PER_CELL);
    const cells = movementCost(state.map.walls, state.map, token.position, position, leftCells);
    if (cells === null) {
      const anyDistance = movementCost(
        state.map.walls,
        state.map,
        token.position,
        position,
        state.map.columns * state.map.rows,
      );
      return { ok: false, code: anyDistance === null ? "BLOCKED_BY_WALL" : "NOT_ENOUGH_MOVEMENT" };
    }
    return {
      ok: true,
      token: { ...token, position, movementUsed: token.movementUsed + cells * FEET_PER_CELL },
    };
  });
}

/** Puts a new token on the map (GM); it starts unharmed and with its full movement. */
export function createToken(
  state: TableState,
  token: Omit<TableToken, "movementUsed" | "gmNotes" | "hitPoints"> & {
    hitPointsMaximum: number | null;
  },
): ActionResult {
  if (!isInsideMap(state, token.position)) return { ok: false, code: "OUT_OF_MAP" };
  if (state.tokens.length >= MAX_TOKENS) return { ok: false, code: "TOO_MANY_TOKENS" };
  const created: TableToken = {
    id: token.id,
    name: token.name,
    kind: token.kind,
    position: { ...token.position },
    isVisibleToPlayers: token.isVisibleToPlayers,
    hitPoints:
      token.hitPointsMaximum === null
        ? null
        : { current: token.hitPointsMaximum, maximum: token.hitPointsMaximum },
    gmNotes: "",
    ownerId: token.ownerId,
    speed: token.speed,
    movementUsed: 0,
  };
  return { ok: true, state: nextRevision(state, { tokens: [...state.tokens, created] }) };
}

/** Gives a token to a player, or takes it back (`null`). The caller checks the player. */
export function setTokenOwner(
  state: TableState,
  tokenId: string,
  ownerId: string | null,
): ActionResult {
  return updateToken(state, tokenId, (token) => ({ ok: true, token: { ...token, ownerId } }));
}

export function setTokenSpeed(state: TableState, tokenId: string, speed: number): ActionResult {
  return updateToken(state, tokenId, (token) => ({ ok: true, token: { ...token, speed } }));
}

/** A new round: every token (or only `tokenId`) gets its full movement back. */
export function newRound(state: TableState, tokenId?: string): ActionResult {
  if (tokenId !== undefined) {
    return updateToken(state, tokenId, (token) => ({
      ok: true,
      token: { ...token, movementUsed: 0 },
    }));
  }
  const tokens = state.tokens.map((token) => ({ ...token, movementUsed: 0 }));
  return { ok: true, state: nextRevision(state, { tokens }) };
}

export function setTokenVisibility(
  state: TableState,
  tokenId: string,
  isVisibleToPlayers: boolean,
): ActionResult {
  return updateToken(state, tokenId, (token) => ({
    ok: true,
    token: { ...token, isVisibleToPlayers },
  }));
}

export function setHitPoints(state: TableState, tokenId: string, current: number): ActionResult {
  return updateToken(state, tokenId, (token) => {
    if (token.hitPoints === null) return { ok: false, code: "NO_HIT_POINTS" };
    if (current > token.hitPoints.maximum) return { ok: false, code: "HIT_POINTS_ABOVE_MAXIMUM" };
    return { ok: true, token: { ...token, hitPoints: { ...token.hitPoints, current } } };
  });
}

/** Reveals (`isRevealed`) or covers cells. Duplicates are ignored. */
export function setFog(
  state: TableState,
  cells: readonly GridPosition[],
  isRevealed: boolean,
): ActionResult {
  if (!cells.every((cell) => isInsideMap(state, cell))) return { ok: false, code: "OUT_OF_MAP" };
  const changed = new Set(cells.map(cellKey));
  const kept = state.revealedCells.filter((cell) => !changed.has(cellKey(cell)));
  const revealedCells = isRevealed ? [...kept, ...uniqueCells(cells)] : kept;
  return { ok: true, state: nextRevision(state, { revealedCells }) };
}

/**
 * Places (`isPresent`) or removes walls (ADR 0004). Duplicates are ignored; a wall on the edge
 * or outside the map rejects the whole action.
 */
export function setWalls(
  state: TableState,
  walls: readonly Wall[],
  isPresent: boolean,
): ActionResult {
  if (!walls.every((wall) => isInteriorWall(wall, state.map))) {
    return { ok: false, code: "WALL_ON_MAP_EDGE" };
  }
  const changed = new Set(walls.map(wallKey));
  const kept = state.map.walls.filter((wall) => !changed.has(wallKey(wall)));
  const next = isPresent ? [...kept, ...uniqueWalls(walls)] : kept;
  return { ok: true, state: nextRevision(state, { map: { ...state.map, walls: next } }) };
}

/** Adds a roll to the history, keeping only the `MAX_ROLL_HISTORY` most recent ones. */
export function appendRoll(state: TableState, roll: TableRoll): ActionResult {
  const rolls = [...state.rolls, roll].slice(-MAX_ROLL_HISTORY);
  return { ok: true, state: nextRevision(state, { rolls }) };
}

type TokenUpdate = { ok: true; token: TableToken } | { ok: false; code: TableErrorCode };

function updateToken(
  state: TableState,
  tokenId: string,
  update: (token: TableToken) => TokenUpdate,
): ActionResult {
  const token = state.tokens.find((candidate) => candidate.id === tokenId);
  if (token === undefined) return { ok: false, code: "TOKEN_NOT_FOUND" };
  const result = update(token);
  if (!result.ok) return result;
  const tokens = state.tokens.map((candidate) =>
    candidate.id === tokenId ? result.token : candidate,
  );
  return { ok: true, state: nextRevision(state, { tokens }) };
}

function nextRevision(state: TableState, changes: Partial<TableState>): TableState {
  return { ...state, ...changes, revision: state.revision + 1 };
}

function isInsideMap(state: TableState, position: GridPosition): boolean {
  return position.column < state.map.columns && position.row < state.map.rows;
}

function uniqueCells(cells: readonly GridPosition[]): GridPosition[] {
  const seen = new Map(cells.map((cell) => [cellKey(cell), cell]));
  return [...seen.values()];
}

function uniqueWalls(walls: readonly Wall[]): Wall[] {
  const seen = new Map(walls.map((wall) => [wallKey(wall), { ...wall }]));
  return [...seen.values()];
}

function cellKey(position: GridPosition): string {
  return `${position.column}:${position.row}`;
}
