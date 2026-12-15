import { rollDice } from "@epiquest/rules";
import type { AttackMessage, TableState, TableToken } from "@epiquest/schemas";
import { describe, expect, it } from "vitest";
import { createDemoTableState } from "./demo-table.js";
import { doubleDice, resolveAttack, type AttackContext } from "./table-attacks.js";

const demo = createDemoTableState();
const lyra: TableToken = {
  ...demo.tokens.find((token) => token.name === "Lyra")!,
  armorClass: 16,
  attacks: [{ name: "Longsword", attackBonus: 5, damage: "1d8 + 3", damageType: "slashing" }],
};
const goblin: TableToken = {
  ...demo.tokens.find((token) => token.name === "Goblin Scout")!,
  armorClass: null,
};
const boss = demo.tokens.find((token) => token.name === "Goblin Boss")!;
const goblinWithAc: TableToken = { ...goblin, armorClass: 15 };

function stateWith(...tokens: TableToken[]): TableState {
  const replaced = new Map(tokens.map((token) => [token.id, token]));
  return { ...demo, tokens: demo.tokens.map((token) => replaced.get(token.id) ?? token) };
}

/** Dice that roll the given values in order, whatever their sides. */
function context(...values: number[]): AttackContext {
  let next = 0;
  let id = 0;
  return {
    roll: (expression) => {
      const outcome = rollDice(expression, () => values[next++] ?? 1);
      return { ok: true, outcome };
    },
    newId: () => `00000000-0000-4000-8000-${String(++id).padStart(12, "0")}`,
    author: { id: "demo-gm", name: "GM" },
    now: () => "2026-12-15T12:00:00.000Z",
  };
}

const message = (changes: Partial<AttackMessage> = {}): AttackMessage => ({
  campaignId: demo.campaignId,
  attackerId: lyra.id,
  attackIndex: 0,
  targetId: goblin.id,
  mode: "normal",
  visibility: "public",
  applyDamage: true,
  ...changes,
});

describe("resolveAttack", () => {
  it("hits when the total reaches the Armor Class, then rolls and applies the damage", () => {
    // 10 + 5 = 15 against AC 15: hit. Damage 4 + 3 = 7: the goblin (7 HP) drops to 0.
    const result = resolveAttack(stateWith(lyra, goblinWithAc), message(), context(10, 4));
    if (!result.ok) throw new Error(result.code);
    expect(result.outcome).toMatchObject({
      isHit: true,
      isCritical: false,
      damageApplied: 7,
      targetArmorClass: 15,
    });
    expect(result.outcome?.attackRoll.label).toBe("Lyra attacks Goblin Scout: Longsword (hit)");
    expect(result.outcome?.damageRoll?.label).toBe("Damage to Goblin Scout: Longsword slashing");
    expect(result.state.tokens.find((token) => token.id === goblin.id)?.hitPoints?.current).toBe(0);
    expect(result.state.rolls.slice(-2).map((roll) => roll.total)).toEqual([15, 7]);
    expect(result.state.revision).toBe(demo.revision + 1);
  });

  it("misses below the Armor Class, without damage", () => {
    const result = resolveAttack(stateWith(lyra, goblinWithAc), message(), context(9));
    if (!result.ok) throw new Error(result.code);
    expect(result.outcome).toMatchObject({ isHit: false, damageRoll: null, damageApplied: null });
    expect(result.state.rolls).toHaveLength(1);
  });

  it("always hits on a natural 20 and doubles the damage dice; always misses on a natural 1", () => {
    const strong = { ...goblin, armorClass: 30 };
    const critical = resolveAttack(stateWith(lyra, strong), message(), context(20, 3, 5));
    if (!critical.ok) throw new Error(critical.code);
    expect(critical.outcome).toMatchObject({ isHit: true, isCritical: true });
    expect(critical.outcome?.damageRoll?.expression).toBe("2d8 + 3");
    expect(critical.outcome?.damageRoll?.total).toBe(11);

    const weak = { ...goblin, armorClass: 1 };
    const fumble = resolveAttack(stateWith(lyra, weak), message(), context(1));
    if (!fumble.ok) throw new Error(fumble.code);
    expect(fumble.outcome?.isHit).toBe(false);
  });

  it("keeps the better d20 with advantage", () => {
    const result = resolveAttack(
      stateWith(lyra, goblinWithAc),
      message({ mode: "advantage", applyDamage: false }),
      context(3, 12, 2),
    );
    if (!result.ok) throw new Error(result.code);
    expect(result.outcome?.attackRoll.expression).toBe("2d20kh1 + 5");
    expect(result.outcome?.isHit).toBe(true);
    expect(result.outcome?.damageApplied).toBeNull();
    expect(result.state.tokens.find((token) => token.id === goblin.id)?.hitPoints?.current).toBe(7);
  });

  it("rolls the damage but leaves it to the GM when the Armor Class is unknown", () => {
    const result = resolveAttack(stateWith(lyra, goblin), message(), context(12, 4));
    if (!result.ok) throw new Error(result.code);
    expect(result.outcome).toMatchObject({ isHit: null, damageApplied: null });
    expect(result.outcome?.damageRoll).not.toBeNull();
  });

  it("makes the rolls secret when a hidden token takes part", () => {
    const result = resolveAttack(
      stateWith(lyra, boss),
      message({ targetId: boss.id }),
      context(10, 4),
    );
    if (!result.ok) throw new Error(result.code);
    expect(result.state.rolls.every((roll) => roll.visibility === "gm")).toBe(true);
  });

  it("refuses an attack the token does not have", () => {
    expect(resolveAttack(stateWith(lyra, goblin), message({ attackIndex: 3 }), context())).toEqual({
      ok: false,
      code: "NO_SUCH_ATTACK",
    });
  });
});

describe("doubleDice", () => {
  it("doubles every dice group, not the modifiers", () => {
    expect(doubleDice("2d6 + 3")).toBe("4d6 + 3");
    expect(doubleDice("1d8 + 1d6 + 2")).toBe("2d8 + 2d6 + 2");
    expect(doubleDice("d4")).toBe("2d4");
  });
});
