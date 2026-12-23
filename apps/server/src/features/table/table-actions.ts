import {
  FEET_PER_CELL,
  immobilizedBy,
  isInteriorWall,
  isMoveBlocked,
  movementCost,
  wallKey,
} from "@epiquest/rules";
import {
  MAX_ROLL_HISTORY,
  MAX_CHAT_MESSAGES,
  MAX_HANDOUTS,
  MAX_TEMPLATES,
  type TableHandout,
  type TableTemplate,
  MAX_TOKENS,
  TABLE_CONDITIONS,
  type TableChatMessage,
  type TableCondition,
  type GridPosition,
  type TableErrorCode,
  type TableRoll,
  type TableState,
  type TableToken,
  type FogMode,
  type SavedMap,
  type Wall,
  type WallEdge,
} from "@epiquest/schemas";
import { removeCombatant } from "./table-combat.js";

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
 * Its owner walks a token (the caller checked that the game allows it and whose turn it is):
 * walls and closed doors block, and the shortest way there (every cell 5 ft, diagonals included)
 * must fit in the movement left. The GM's own moves (`moveToken`) are free.
 *
 * The walk stays on revealed cells (the start aside, for a token in the fog): a walk into or
 * through the fog would let a player probe the hidden walls cell by cell from the answers
 * (ADR 0004). Every wall between two revealed cells is one players already see, so telling
 * "blocked by a wall" from "not enough movement" gives nothing away.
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
    if (isImmobilized(token)) return { ok: false, code: "TOKEN_CANNOT_MOVE" };
    const revealed = new Set(state.revealedCells.map((cell) => `${cell.column}:${cell.row}`));
    const isRevealed = (cell: GridPosition) => revealed.has(`${cell.column}:${cell.row}`);
    if (!isRevealed(position)) return { ok: false, code: "CELL_IN_FOG" };
    const leftCells = Math.floor(movementLeft(token) / FEET_PER_CELL);
    const { walls } = state.map;
    const from = token.position;
    const cells = movementCost(walls, state.map, from, position, leftCells, isRevealed);
    if (cells === null) {
      const anyLength = state.map.columns * state.map.rows;
      const reachable = movementCost(walls, state.map, from, position, anyLength, isRevealed);
      return { ok: false, code: reachable === null ? "BLOCKED_BY_WALL" : "NOT_ENOUGH_MOVEMENT" };
    }
    const movementUsed = token.movementUsed + cells * FEET_PER_CELL;
    return { ok: true, token: { ...token, position, movementUsed } };
  });
}

/**
 * Feet a token may still walk: its speed, plus its Dashes, minus what it walked; none while a
 * condition or 0 HP keeps it from moving.
 */
export function movementLeft(token: TableToken): number {
  if (isImmobilized(token)) return 0;
  return Math.max(0, token.speed + token.extraMovement - token.movementUsed);
}

/** Grappled, restrained, paralyzed, petrified, stunned, unconscious, or at 0 HP (SRD 5.1). */
export function isImmobilized(token: TableToken): boolean {
  return immobilizedBy(token.conditions, token.hitPoints?.current ?? null) !== null;
}

/** Gives a token to a player, or takes it back (`null`). The caller checks the player. */
export function setTokenOwner(
  state: TableState,
  tokenId: string,
  ownerId: string | null,
): ActionResult {
  return updateToken(state, tokenId, (token) => ({ ok: true, token: { ...token, ownerId } }));
}

/**
 * Character tokens whose character no longer is in the game (its player chose another one, or
 * left) go back to nobody: their former player can no longer walk them nor see them hidden.
 * `null` when nothing changes.
 */
export function releaseCharacterTokens(
  state: TableState,
  charactersInGame: ReadonlySet<string>,
): TableState | null {
  const isOrphan = (token: TableToken) =>
    token.ownerId !== null &&
    token.characterId !== null &&
    !charactersInGame.has(token.characterId);
  if (!state.tokens.some(isOrphan)) return null;
  const tokens = state.tokens.map((token) =>
    isOrphan(token) ? { ...token, ownerId: null } : token,
  );
  return nextRevision(state, { tokens });
}

export function setTokenSpeed(state: TableState, tokenId: string, speed: number): ActionResult {
  return updateToken(state, tokenId, (token) => ({ ok: true, token: { ...token, speed } }));
}

/** Movement back to full: for every token, or only `tokenId`. Dashes end with it. */
export function newRound(state: TableState, tokenId?: string): ActionResult {
  if (tokenId !== undefined) {
    return updateToken(state, tokenId, (token) => ({ ok: true, token: freshMovement(token) }));
  }
  return { ok: true, state: nextRevision(state, { tokens: state.tokens.map(freshMovement) }) };
}

/** The token Dashes (SRD: an action, or a bonus action for some): its speed again until the next reset. */
export function dash(state: TableState, tokenId: string): ActionResult {
  return updateToken(state, tokenId, (token) => ({
    ok: true,
    token: { ...token, extraMovement: token.extraMovement + token.speed },
  }));
}

/** A token at the start of its turn, or after a "New round": nothing walked, no Dash. */
export function freshMovement(token: TableToken): TableToken {
  return token.movementUsed === 0 && token.extraMovement === 0
    ? token
    : { ...token, movementUsed: 0, extraMovement: 0 };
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

/** Adds a journal entry, or replaces the one with the same id. */
export function saveHandout(state: TableState, handout: TableHandout): ActionResult {
  const index = state.handouts.findIndex((existing) => existing.id === handout.id);
  if (index === -1) {
    if (state.handouts.length >= MAX_HANDOUTS) return { ok: false, code: "TOO_MANY_HANDOUTS" };
    return { ok: true, state: nextRevision(state, { handouts: [...state.handouts, handout] }) };
  }
  const handouts = state.handouts.map((existing, position) =>
    position === index ? handout : existing,
  );
  return { ok: true, state: nextRevision(state, { handouts }) };
}

/** Deletes a journal entry. */
export function removeHandout(state: TableState, handoutId: string): ActionResult {
  if (!state.handouts.some((handout) => handout.id === handoutId)) {
    return { ok: false, code: "HANDOUT_NOT_FOUND" };
  }
  const handouts = state.handouts.filter((handout) => handout.id !== handoutId);
  return { ok: true, state: nextRevision(state, { handouts }) };
}

/** Draws an area of effect. Its origin and direction must be on the map. */
export function placeTemplate(state: TableState, template: TableTemplate): ActionResult {
  if (state.templates.length >= MAX_TEMPLATES) return { ok: false, code: "TOO_MANY_TEMPLATES" };
  if (!isInsideMap(state, template.origin) || !isInsideMap(state, template.toward)) {
    return { ok: false, code: "OUT_OF_MAP" };
  }
  return { ok: true, state: nextRevision(state, { templates: [...state.templates, template] }) };
}

/** Erases an area of effect. */
export function removeTemplate(state: TableState, templateId: string): ActionResult {
  if (!state.templates.some((template) => template.id === templateId)) {
    return { ok: false, code: "TEMPLATE_NOT_FOUND" };
  }
  const templates = state.templates.filter((template) => template.id !== templateId);
  return { ok: true, state: nextRevision(state, { templates }) };
}

/** Adds a chat message, keeping the latest `MAX_CHAT_MESSAGES`. */
export function appendChat(state: TableState, message: TableChatMessage): ActionResult {
  const chat = [...state.chat, message].slice(-MAX_CHAT_MESSAGES);
  return { ok: true, state: nextRevision(state, { chat }) };
}

/** Puts a token under a condition (`isActive`) or ends it. Conditions stay in SRD order. */
export function setCondition(
  state: TableState,
  tokenId: string,
  condition: TableCondition,
  isActive: boolean,
  rounds: number | null = null,
): ActionResult {
  return updateToken(state, tokenId, (token) => {
    const others = token.conditions.filter((existing) => existing !== condition);
    const conditions = isActive
      ? TABLE_CONDITIONS.filter((item) => item === condition || others.includes(item))
      : others;
    // Setting a condition again replaces its duration; removing it drops the duration.
    const otherRounds = token.conditionRounds.filter((item) => item.condition !== condition);
    const conditionRounds =
      isActive && rounds !== null ? [...otherRounds, { condition, rounds }] : otherRounds;
    return { ok: true, token: { ...token, conditions, conditionRounds } };
  });
}

/**
 * End of a token's turn: its timed conditions lose a round, and those at zero end. Returns the
 * conditions that ended, for the announcement.
 */
export function countDownConditions(
  state: TableState,
  tokenId: string,
): { state: TableState; ended: TableCondition[] } {
  const token = state.tokens.find((candidate) => candidate.id === tokenId);
  if (token === undefined || token.conditionRounds.length === 0) return { state, ended: [] };
  const ended = token.conditionRounds
    .filter((item) => item.rounds <= 1)
    .map((item) => item.condition);
  const conditionRounds = token.conditionRounds
    .filter((item) => item.rounds > 1)
    .map((item) => ({ ...item, rounds: item.rounds - 1 }));
  const conditions = token.conditions.filter((condition) => !ended.includes(condition));
  return {
    state: {
      ...state,
      tokens: state.tokens.map((candidate) =>
        candidate.id === tokenId ? { ...candidate, conditions, conditionRounds } : candidate,
      ),
    },
    ended,
  };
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

export function setFogMode(state: TableState, fogMode: FogMode): ActionResult {
  return { ok: true, state: nextRevision(state, { fogMode }) };
}

/**
 * Places a library map: the fog and the areas of effect start over, tokens that no longer fit
 * leave the table (and the combat). The library map stays as it was (ADR 0007).
 */
export function loadMap(state: TableState, map: SavedMap): ActionResult {
  let next = state;
  for (const token of state.tokens) {
    if (token.position.column < map.columns && token.position.row < map.rows) continue;
    const removed = removeToken(next, token.id);
    if (!removed.ok) return removed;
    next = removed.state;
  }
  return {
    ok: true,
    state: nextRevision(next, {
      map: {
        name: map.name,
        columns: map.columns,
        rows: map.rows,
        walls: map.walls.map((wall) => ({ ...wall })),
        sourceMapId: map.id,
        backgroundImageId: map.backgroundImageId,
      },
      revealedCells: [],
      templates: [],
    }),
  };
}

/** Opens or closes the door already on an edge; a plain wall has no door to open. */
export function setDoor(state: TableState, edge: WallEdge, isOpen: boolean): ActionResult {
  const key = wallKey(edge);
  const target = state.map.walls.find((wall) => wallKey(wall) === key);
  if (target?.door === undefined) return { ok: false, code: "DOOR_NOT_FOUND" };
  const walls = state.map.walls.map((wall) =>
    wall === target ? { ...wall, door: { isOpen } } : wall,
  );
  return { ok: true, state: nextRevision(state, { map: { ...state.map, walls } }) };
}

/** Places new tokens, already given their ids. Every token must fit on the map. */
export function addTokens(state: TableState, tokens: readonly TableToken[]): ActionResult {
  if (state.tokens.length + tokens.length > MAX_TOKENS)
    return { ok: false, code: "TOO_MANY_TOKENS" };
  if (!tokens.every((token) => isInsideMap(state, token.position))) {
    return { ok: false, code: "OUT_OF_MAP" };
  }
  return { ok: true, state: nextRevision(state, { tokens: [...state.tokens, ...tokens] }) };
}

/** Takes a token off the map. It also leaves the combat; if it was acting, the turn passes on. */
export function removeToken(state: TableState, tokenId: string): ActionResult {
  if (!state.tokens.some((token) => token.id === tokenId)) {
    return { ok: false, code: "TOKEN_NOT_FOUND" };
  }
  const tokens = state.tokens.filter((token) => token.id !== tokenId);
  const inCombat = state.combat?.combatants.some((combatant) => combatant.tokenId === tokenId);
  if (state.combat === null || inCombat !== true) {
    return { ok: true, state: nextRevision(state, { tokens }) };
  }
  const left = removeCombatant(state, tokenId);
  if (!left.ok) return left;
  return { ok: true, state: { ...left.state, tokens } };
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
