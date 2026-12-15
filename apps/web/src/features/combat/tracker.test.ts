import { describe, expect, it } from "vitest";
import {
  type CombatAction,
  combatReducer,
  type CombatState,
  EMPTY_COMBAT,
  loadCombat,
  missingInitiative,
  numberedNames,
  turnOrder,
} from "./tracker";

function run(...actions: CombatAction[]): CombatState {
  return actions.reduce(combatReducer, EMPTY_COMBAT);
}

const add: CombatAction = {
  type: "add",
  combatants: [
    {
      id: "a",
      name: "Aria",
      kind: "character",
      monster: null,
      initiativeBonus: 3,
      armorClass: 16,
      maxHitPoints: 12,
    },
    {
      id: "g1",
      name: "Goblin 1",
      kind: "monster",
      monster: "goblin",
      initiativeBonus: 2,
      armorClass: 15,
      maxHitPoints: 7,
    },
    {
      id: "g2",
      name: "Goblin 2",
      kind: "monster",
      monster: "goblin",
      initiativeBonus: 2,
      armorClass: 15,
      maxHitPoints: 7,
    },
  ],
};
const rolled: CombatAction[] = [
  add,
  { type: "set-initiative", id: "a", initiative: 12, detail: null },
  { type: "set-initiative", id: "g1", initiative: 15, detail: "1d20 [13] + 2 = 15" },
  { type: "set-initiative", id: "g2", initiative: 12, detail: null },
];

describe("Combat tracker", () => {
  it("orders by initiative, then bonus, with unrolled combatants last", () => {
    const state = run(add, { type: "set-initiative", id: "g2", initiative: 9, detail: null });
    expect(turnOrder(state.combatants).map((c) => c.id)).toEqual(["g2", "a", "g1"]);
    expect(turnOrder(run(...rolled).combatants).map((c) => c.id)).toEqual(["g1", "a", "g2"]);
    expect(missingInitiative(run(add)).map((c) => c.id)).toEqual(["a", "g1", "g2"]);
  });

  it("goes round the order and counts rounds", () => {
    let state = run(...rolled, { type: "start" });
    expect([state.round, state.turnId]).toEqual([1, "g1"]);
    state = combatReducer(combatReducer(state, { type: "next" }), { type: "next" });
    expect(state.turnId).toBe("g2");
    state = combatReducer(state, { type: "next" });
    expect([state.round, state.turnId]).toEqual([2, "g1"]);
    state = combatReducer(state, { type: "previous" });
    expect([state.round, state.turnId]).toEqual([1, "g2"]);
  });

  it("does not go back before the first turn", () => {
    const state = run(...rolled, { type: "start" }, { type: "previous" });
    expect([state.round, state.turnId]).toEqual([1, "g1"]);
  });

  it("skips defeated monsters but not characters at 0 hit points", () => {
    const state = run(
      ...rolled,
      { type: "damage", id: "a", amount: 30 },
      { type: "damage", id: "g2", amount: 30 },
      { type: "start" },
      { type: "next" },
      { type: "next" },
    );
    // Aria is down but still takes turns (death saves); Goblin 2 is skipped.
    expect([state.round, state.turnId]).toEqual([2, "g1"]);
    expect(state.log[0]).toBe("Round 2: a new round begins");
  });

  it("takes damage from temporary hit points first and never below 0", () => {
    const state = run(
      add,
      { type: "set-temp", id: "a", amount: 5 },
      { type: "set-temp", id: "a", amount: 3 },
      { type: "damage", id: "a", amount: 8 },
    );
    const aria = state.combatants.find((c) => c.id === "a");
    expect([aria?.tempHitPoints, aria?.hitPoints]).toEqual([0, 9]);
    expect(state.log[0]).toBe("Aria takes 8 damage (9/12 HP)");
    const healed = combatReducer(state, { type: "heal", id: "a", amount: 50 });
    expect(healed.combatants.find((c) => c.id === "a")?.hitPoints).toBe(12);
  });

  it("toggles conditions and logs them", () => {
    const state = run(add, { type: "toggle-condition", id: "g1", condition: "prone" });
    expect(state.combatants.find((c) => c.id === "g1")?.conditions).toEqual(["prone"]);
    expect(state.log[0]).toBe("Goblin 1 is now prone");
    const cleared = combatReducer(state, {
      type: "toggle-condition",
      id: "g1",
      condition: "prone",
    });
    expect(cleared.combatants.find((c) => c.id === "g1")?.conditions).toEqual([]);
  });

  it("passes the turn on when the current combatant is removed", () => {
    const state = run(...rolled, { type: "start" }, { type: "remove", id: "g1" });
    expect(state.turnId).toBe("a");
    expect(state.combatants).toHaveLength(2);
  });

  it("numbers monsters after those already in the fight", () => {
    expect(numberedNames("Goblin", 2, run(add).combatants)).toEqual(["Goblin 3", "Goblin 4"]);
    expect(numberedNames("Orc", 1, [])).toEqual(["Orc 1"]);
  });

  it("restores a saved combat and ignores a broken one", () => {
    const state = run(...rolled);
    expect(loadCombat(JSON.stringify(state))).toEqual(state);
    expect(loadCombat("{not json")).toEqual(EMPTY_COMBAT);
    expect(loadCombat(JSON.stringify({ round: "x" }))).toEqual(EMPTY_COMBAT);
  });
});
