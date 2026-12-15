import type { TableState } from "@epiquest/schemas";
import { describe, expect, it } from "vitest";
import { createDemoTableState } from "./demo-table.js";
import { setCondition, setHitPoints, type ActionResult } from "./table-actions.js";
import { applyCombatAction } from "./table-combat.js";

const demo = createDemoTableState();
const idOf = (name: string) => demo.tokens.find((token) => token.name === name)!.id;
const LYRA = idOf("Lyra");
const BRANN = idOf("Brann");
const GOBLIN = idOf("Goblin Scout");
const MISSING_ID = "99999999-9999-4999-8999-999999999999";

function ok(result: ActionResult): TableState {
  if (!result.ok) throw new Error(`Action rejected: ${result.code}`);
  return result.state;
}

/** Lyra 15, goblin 12, Brann 8. */
function readyCombat(): TableState {
  let state = ok(applyCombatAction(demo, { type: "add", tokenIds: [LYRA, BRANN, GOBLIN] }));
  for (const [tokenId, initiative] of [
    [LYRA, 15],
    [BRANN, 8],
    [GOBLIN, 12],
  ] as const) {
    state = ok(applyCombatAction(state, { type: "set-initiative", tokenId, initiative }));
  }
  return state;
}

describe("table combat", () => {
  it("creates the combat when the first tokens are added, ignoring duplicates", () => {
    const state = ok(applyCombatAction(demo, { type: "add", tokenIds: [LYRA, LYRA] }));
    expect(state.combat).toEqual({
      round: 0,
      currentTokenId: null,
      combatants: [{ tokenId: LYRA, initiative: null }],
    });
    expect(state.revision).toBe(demo.revision + 1);
    expect(demo.combat).toBeNull();
    const again = ok(applyCombatAction(state, { type: "add", tokenIds: [LYRA, BRANN] }));
    expect(again.combat?.combatants.map((combatant) => combatant.tokenId)).toEqual([LYRA, BRANN]);
  });

  it("refuses an unknown token, and actions on a missing combat or combatant", () => {
    expect(applyCombatAction(demo, { type: "add", tokenIds: [MISSING_ID] })).toMatchObject({
      code: "TOKEN_NOT_FOUND",
    });
    expect(applyCombatAction(demo, { type: "start" })).toMatchObject({ code: "NO_COMBAT" });
    expect(applyCombatAction(demo, { type: "end" })).toMatchObject({ code: "NO_COMBAT" });
    const state = readyCombat();
    expect(
      applyCombatAction(state, { type: "set-initiative", tokenId: idOf("Wolf"), initiative: 3 }),
    ).toMatchObject({ code: "NOT_A_COMBATANT" });
    expect(applyCombatAction(state, { type: "next" })).toMatchObject({
      code: "COMBAT_NOT_STARTED",
    });
  });

  it("refuses to start while a combatant has no initiative", () => {
    const state = ok(applyCombatAction(demo, { type: "add", tokenIds: [LYRA] }));
    expect(applyCombatAction(state, { type: "start" })).toMatchObject({
      code: "MISSING_INITIATIVE",
    });
  });

  it("starts with the highest initiative and goes round by round", () => {
    let state = ok(applyCombatAction(readyCombat(), { type: "start" }));
    expect(state.combat).toMatchObject({ round: 1, currentTokenId: LYRA });
    state = ok(applyCombatAction(state, { type: "next" }));
    expect(state.combat?.currentTokenId).toBe(GOBLIN);
    state = ok(applyCombatAction(state, { type: "next" }));
    state = ok(applyCombatAction(state, { type: "next" }));
    expect(state.combat).toMatchObject({ round: 2, currentTokenId: LYRA });
    state = ok(applyCombatAction(state, { type: "previous" }));
    expect(state.combat).toMatchObject({ round: 1, currentTokenId: BRANN });
  });

  it("does not go back before the first turn", () => {
    const state = ok(applyCombatAction(readyCombat(), { type: "start" }));
    const back = ok(applyCombatAction(state, { type: "previous" }));
    expect(back.combat).toMatchObject({ round: 1, currentTokenId: LYRA });
  });

  it("skips a defeated creature but not a character at 0 HP", () => {
    let state = ok(applyCombatAction(readyCombat(), { type: "start" }));
    state = ok(setHitPoints(state, GOBLIN, 0));
    state = ok(setHitPoints(state, BRANN, 0));
    state = ok(applyCombatAction(state, { type: "next" }));
    expect(state.combat?.currentTokenId).toBe(BRANN);
  });

  it("passes the turn on when the acting combatant is removed", () => {
    let state = ok(applyCombatAction(readyCombat(), { type: "start" }));
    state = ok(applyCombatAction(state, { type: "remove", tokenId: LYRA }));
    expect(state.combat?.currentTokenId).toBe(GOBLIN);
    expect(state.combat?.combatants).toHaveLength(2);
  });

  it("ends the combat", () => {
    const state = ok(applyCombatAction(readyCombat(), { type: "end" }));
    expect(state.combat).toBeNull();
  });
});

describe("table combat: timed conditions", () => {
  const conditionsOf = (state: TableState, id: string) =>
    state.tokens.find((token) => token.id === id)!;

  it("counts a condition down at the end of its token's turns and ends it at zero", () => {
    // Lyra (first in the order) is frightened for 2 rounds, the goblin poisoned until removed.
    let state = ok(setCondition(readyCombat(), LYRA, "frightened", true, 2));
    state = ok(setCondition(state, GOBLIN, "poisoned", true));
    state = ok(applyCombatAction(state, { type: "start" }));

    state = ok(applyCombatAction(state, { type: "next" })); // end of Lyra's turn: 1 round left
    expect(conditionsOf(state, LYRA).conditionRounds).toEqual([
      { condition: "frightened", rounds: 1 },
    ]);
    state = ok(applyCombatAction(state, { type: "next" })); // goblin's turn ends: nothing timed
    state = ok(applyCombatAction(state, { type: "next" })); // Brann's turn ends
    expect(conditionsOf(state, LYRA).conditions).toEqual(["frightened"]);
    state = ok(applyCombatAction(state, { type: "next" })); // end of Lyra's second turn: it ends
    expect(conditionsOf(state, LYRA)).toMatchObject({ conditions: [], conditionRounds: [] });
    expect(conditionsOf(state, GOBLIN).conditions).toEqual(["poisoned"]);
  });

  it("does not count down when the GM goes back a turn", () => {
    let state = ok(setCondition(readyCombat(), BRANN, "prone", true, 1));
    state = ok(applyCombatAction(state, { type: "start" }));
    state = ok(applyCombatAction(state, { type: "previous" }));
    expect(conditionsOf(state, BRANN).conditions).toEqual(["prone"]);
  });

  it("drops the duration when the condition is removed or set again without one", () => {
    let state = ok(setCondition(demo, LYRA, "blinded", true, 3));
    state = ok(setCondition(state, LYRA, "blinded", true));
    expect(conditionsOf(state, LYRA)).toMatchObject({
      conditions: ["blinded"],
      conditionRounds: [],
    });
  });
});
