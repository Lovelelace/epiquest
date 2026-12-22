import { describe, expect, it } from "vitest";
import {
  addItem,
  applyDamage,
  changeMoney,
  changeSpellSlot,
  equipItem,
  grantTemporaryHitPoints,
  heal,
  LifeRuleError,
  longRest,
  removeItem,
  shortRest,
} from "./life.js";

const coins = (values: Partial<Record<"cp" | "sp" | "ep" | "gp" | "pp", number>>) => ({
  cp: 0,
  sp: 0,
  ep: 0,
  gp: 0,
  pp: 0,
  ...values,
});

describe("hit points", () => {
  it("removes temporary HP first", () => {
    expect(applyDamage({ current: 10, temporary: 4 }, 6)).toEqual({ current: 8, temporary: 0 });
    expect(applyDamage({ current: 10, temporary: 4 }, 3)).toEqual({ current: 10, temporary: 1 });
  });

  it("does not go below 0 HP", () => {
    expect(applyDamage({ current: 5, temporary: 0 }, 12)).toEqual({ current: 0, temporary: 0 });
  });

  it("heals neither above the maximum nor temporary HP", () => {
    expect(heal({ current: 5, temporary: 2 }, 10, 12)).toEqual({ current: 12, temporary: 2 });
  });

  it("keeps the highest temporary HP value without stacking", () => {
    expect(grantTemporaryHitPoints({ current: 5, temporary: 6 }, 4).temporary).toBe(6);
    expect(grantTemporaryHitPoints({ current: 5, temporary: 2 }, 4).temporary).toBe(4);
  });
});

describe("rests", () => {
  const state = {
    hitPoints: { current: 3, temporary: 2 },
    hitDiceRemaining: 3,
    spellSlotsUsed: [2, 1],
    pactSlotsUsed: 1,
  };

  it("short rest: each hit die restores die + Con and Pact Magic is recovered", () => {
    const values = [4, 1];
    const result = shortRest({
      state,
      hitDiceToSpend: 2,
      hitDie: 8,
      constitutionModifier: -2,
      maximum: 20,
      rollDie: () => values.shift() ?? 1,
    });
    expect(result.rolls).toEqual([
      { value: 4, healed: 2 },
      { value: 1, healed: 0 },
    ]);
    expect(result.state).toEqual({
      ...state,
      hitPoints: { current: 5, temporary: 2 },
      hitDiceRemaining: 1,
      pactSlotsUsed: 0,
    });
  });

  it("short rest: refuses to spend more hit dice than remain", () => {
    expect(() =>
      shortRest({
        state,
        hitDiceToSpend: 4,
        hitDie: 8,
        constitutionModifier: 0,
        maximum: 20,
        rollDie: () => 1,
      }),
    ).toThrow(LifeRuleError);
  });

  it("long rest: all HP and slots, half the hit dice (at least 1)", () => {
    expect(longRest({ ...state, hitDiceRemaining: 0 }, 20, 5)).toEqual({
      hitPoints: { current: 20, temporary: 0 },
      hitDiceRemaining: 2,
      spellSlotsUsed: [0, 0],
      pactSlotsUsed: 0,
    });
    expect(longRest({ ...state, hitDiceRemaining: 0 }, 8, 1).hitDiceRemaining).toBe(1);
    expect(longRest({ ...state, hitDiceRemaining: 4 }, 20, 5).hitDiceRemaining).toBe(5);
  });
});

describe("money", () => {
  it("adds coins", () => {
    expect(changeMoney(coins({ gp: 15 }), { gp: 5, sp: 3 })).toEqual(coins({ gp: 20, sp: 3 }));
  });

  it("makes change with the smallest larger coin", () => {
    expect(changeMoney(coins({ gp: 1 }), { sp: -3 })).toEqual(coins({ ep: 1, sp: 2 }));
    expect(changeMoney(coins({ pp: 1 }), { cp: -1 })).toEqual(
      coins({ gp: 9, ep: 1, sp: 4, cp: 9 }),
    );
  });

  it("refuses spending more than the purse holds", () => {
    expect(() => changeMoney(coins({ gp: 1 }), { gp: -2 })).toThrow(LifeRuleError);
  });
});

describe("spell slots", () => {
  const fresh = { spellSlotsUsed: [0], pactSlotsUsed: 0 };

  it("spends a slot of its level, then gives it back", () => {
    const available = { slots: [4, 2], pact: null };
    const spent = changeSpellSlot(fresh, available, 2, "spend");
    expect(spent.spellSlotsUsed).toEqual([0, 1]);
    expect(changeSpellSlot(spent, available, 2, "recover").spellSlotsUsed).toEqual([0, 0]);
  });

  it("counts Pact Magic apart", () => {
    const available = { slots: [], pact: { count: 1, slotLevel: 1 } };
    const spent = changeSpellSlot(fresh, available, "pact", "spend");
    expect(spent.pactSlotsUsed).toBe(1);
    expect(() => changeSpellSlot(spent, available, "pact", "spend")).toThrow(LifeRuleError);
  });

  it("refuses a slot the character does not have, or has not spent", () => {
    const available = { slots: [2], pact: null };
    expect(() => changeSpellSlot(fresh, available, 3, "spend")).toThrow(LifeRuleError);
    expect(() => changeSpellSlot(fresh, available, "pact", "spend")).toThrow(LifeRuleError);
    expect(() => changeSpellSlot(fresh, available, 1, "recover")).toThrow(LifeRuleError);
  });
});

describe("inventory", () => {
  const dagger = { slug: "dagger", name: "Dagger", quantity: 1, weight: 1 };

  it("adds an item or increases its quantity", () => {
    const once = addItem([], dagger);
    expect(once).toEqual([{ ...dagger, isEquipped: false }]);
    expect(addItem(once, dagger)[0]?.quantity).toBe(2);
  });

  it("removes a quantity or the whole item", () => {
    const inventory = addItem([], { ...dagger, quantity: 3 });
    expect(removeItem(inventory, "dagger", 1)[0]?.quantity).toBe(2);
    expect(removeItem(inventory, "dagger", 5)).toEqual([]);
    expect(() => removeItem(inventory, "rope", 1)).toThrow(LifeRuleError);
  });

  it("equips and unequips an inventory item", () => {
    expect(equipItem(addItem([], dagger), "dagger", true)[0]?.isEquipped).toBe(true);
    expect(() => equipItem([], "dagger", true)).toThrow(LifeRuleError);
  });
});
