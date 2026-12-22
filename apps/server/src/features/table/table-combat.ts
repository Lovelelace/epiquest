import { countDownConditions, freshMovement } from "./table-actions.js";
import { initiativeOrder } from "@epiquest/rules";
import type { CombatAction, TableCombat, TableState, TableToken } from "@epiquest/schemas";
import type { ActionResult } from "./table-actions.js";

/*
 * Combat on the table, as pure functions (ARCH-08), like the other table actions: each returns a
 * new state whose revision has increased by one, or a stable error code.
 */

const EMPTY_COMBAT: TableCombat = { round: 0, currentTokenId: null, combatants: [] };

export function applyCombatAction(state: TableState, action: CombatAction): ActionResult {
  switch (action.type) {
    case "add":
      return addCombatants(state, action.tokenIds);
    case "remove":
      return removeCombatant(state, action.tokenId);
    case "set-initiative":
      return setInitiative(state, action.tokenId, action.initiative);
    case "start":
      return startCombat(state);
    case "next":
      return changeTurn(state, 1);
    case "previous":
      return changeTurn(state, -1);
    case "end":
      return state.combat === null ? { ok: false, code: "NO_COMBAT" } : withCombat(state, null);
  }
}

/** Adds tokens to the combat, creating it if needed. Tokens already in it are ignored. */
export function addCombatants(state: TableState, tokenIds: readonly string[]): ActionResult {
  if (!tokenIds.every((id) => state.tokens.some((token) => token.id === id))) {
    return { ok: false, code: "TOKEN_NOT_FOUND" };
  }
  const combat = state.combat ?? EMPTY_COMBAT;
  const present = new Set(combat.combatants.map((combatant) => combatant.tokenId));
  const added = [...new Set(tokenIds)]
    .filter((id) => !present.has(id))
    .map((tokenId) => ({ tokenId, initiative: null }));
  return withCombat(state, { ...combat, combatants: [...combat.combatants, ...added] });
}

/** Removes a combatant. If it was acting, the turn passes to the next one. */
export function removeCombatant(state: TableState, tokenId: string): ActionResult {
  const combat = state.combat;
  if (combat === null) return { ok: false, code: "NO_COMBAT" };
  if (!combat.combatants.some((combatant) => combatant.tokenId === tokenId)) {
    return { ok: false, code: "NOT_A_COMBATANT" };
  }
  const successor =
    combat.currentTokenId === tokenId ? nextActor(state, combat, 1) : combat.currentTokenId;
  return withCombat(state, {
    ...combat,
    currentTokenId: successor === tokenId ? null : successor,
    combatants: combat.combatants.filter((combatant) => combatant.tokenId !== tokenId),
  });
}

export function setInitiative(
  state: TableState,
  tokenId: string,
  initiative: number,
): ActionResult {
  const combat = state.combat;
  if (combat === null) return { ok: false, code: "NO_COMBAT" };
  if (!combat.combatants.some((combatant) => combatant.tokenId === tokenId)) {
    return { ok: false, code: "NOT_A_COMBATANT" };
  }
  return withCombat(state, {
    ...combat,
    combatants: combat.combatants.map((combatant) =>
      combatant.tokenId === tokenId ? { ...combatant, initiative } : combatant,
    ),
  });
}

/** Starts round 1 with the highest initiative still standing. */
export function startCombat(state: TableState): ActionResult {
  const combat = state.combat;
  if (combat === null || combat.combatants.length === 0) return { ok: false, code: "NO_COMBAT" };
  if (combat.combatants.some((combatant) => combatant.initiative === null)) {
    return { ok: false, code: "MISSING_INITIATIVE" };
  }
  const order = initiativeOrder(combat.combatants);
  const first = order.find((combatant) => !isOut(state, combatant.tokenId)) ?? order[0]!;
  return withCombat(startTurn(state, first.tokenId), {
    ...combat,
    round: 1,
    currentTokenId: first.tokenId,
  });
}

/**
 * Passes the turn forward (`1`) or back (`-1`), skipping defeated creatures. Going past the last
 * combatant starts a new round; going back before the first returns to the previous round.
 */
export function changeTurn(state: TableState, step: 1 | -1): ActionResult {
  const combat = state.combat;
  if (combat === null) return { ok: false, code: "NO_COMBAT" };
  if (combat.currentTokenId === null) return { ok: false, code: "COMBAT_NOT_STARTED" };
  const order = initiativeOrder(combat.combatants).map((combatant) => combatant.tokenId);
  const current = order.indexOf(combat.currentTokenId);
  const next = nextActor(state, combat, step);
  const nextIndex = order.indexOf(next ?? combat.currentTokenId);
  const wrapped = step === 1 ? nextIndex <= current : nextIndex >= current;
  const round = wrapped ? Math.max(1, combat.round + step) : combat.round;
  if (step === -1 && wrapped && combat.round === 1) return withCombat(state, combat);
  // Ending a turn (forward only) counts down the timed conditions of the token whose turn ends.
  const counted = step === 1 ? countDownConditions(state, combat.currentTokenId).state : state;
  // Starting a turn (forward only) gives the token its movement back; going back to undo a
  // mistake leaves it as it was.
  const started = step === 1 && next !== null ? startTurn(counted, next) : counted;
  return withCombat(started, { ...combat, round, currentTokenId: next });
}

/** Start of a token's turn: it gets its whole movement back (speed, no Dash yet). */
function startTurn(state: TableState, tokenId: string): TableState {
  return {
    ...state,
    tokens: state.tokens.map((token) => (token.id === tokenId ? freshMovement(token) : token)),
  };
}

/** The next combatant able to act, in turn order, or the current one if no other can. */
function nextActor(state: TableState, combat: TableCombat, step: 1 | -1): string | null {
  const order = initiativeOrder(combat.combatants).map((combatant) => combatant.tokenId);
  if (order.length === 0) return null;
  const current = Math.max(0, order.indexOf(combat.currentTokenId ?? ""));
  for (let offset = 1; offset <= order.length; offset += 1) {
    const candidate = order[(current + step * offset + order.length * offset) % order.length]!;
    if (!isOut(state, candidate)) return candidate;
  }
  return combat.currentTokenId;
}

/** A creature at 0 HP is out of the fight; a character at 0 HP keeps its turns (death saves). */
function isOut(state: TableState, tokenId: string): boolean {
  const token: TableToken | undefined = state.tokens.find((candidate) => candidate.id === tokenId);
  return token !== undefined && token.kind !== "character" && token.hitPoints?.current === 0;
}

function withCombat(state: TableState, combat: TableCombat | null): ActionResult {
  return { ok: true, state: { ...state, combat, revision: state.revision + 1 } };
}
