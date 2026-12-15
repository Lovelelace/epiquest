import { rollDice } from "@epiquest/rules";
import type { SaveMessage, TableState } from "@epiquest/schemas";
import { describe, expect, it } from "vitest";
import { createDemoTableState } from "./demo-table.js";
import type { AttackContext } from "./table-attacks.js";
import { resolveSave } from "./table-saves.js";

const demo = createDemoTableState();
const token = (name: string) => demo.tokens.find((item) => item.name === name)!;
const LYRA = token("Lyra"); // Dexterity save +5, 12 HP
const GOBLIN = token("Goblin Scout"); // Dexterity save +2, 7 HP
const BOSS = token("Goblin Boss"); // hidden from players, 21 HP

/** Dice that roll the given values in order, whatever their sides. */
function context(...values: number[]): AttackContext {
  let next = 0;
  let id = 0;
  return {
    roll: (expression) => ({ ok: true, outcome: rollDice(expression, () => values[next++] ?? 1) }),
    newId: () => `00000000-0000-4000-8000-${String(++id).padStart(12, "0")}`,
    author: { id: "demo-gm", name: "GM" },
    now: () => "2026-12-15T12:00:00.000Z",
  };
}

const message = (changes: Partial<SaveMessage> = {}): SaveMessage => ({
  campaignId: demo.campaignId,
  label: "Fireball",
  tokenIds: [LYRA.id, GOBLIN.id],
  ability: "dex",
  dc: 13,
  damage: "2d6",
  damageType: "fire",
  onSuccess: "half",
  applyDamage: true,
  visibility: "public",
  ...changes,
});

const hitPoints = (state: TableState, id: string) =>
  state.tokens.find((item) => item.id === id)!.hitPoints!.current;

describe("resolveSave", () => {
  it("rolls the damage once: full on a failure, half on a success", () => {
    // Damage 4 + 5 = 9. Lyra: 8 + 5 = 13 against DC 13, success: 4. Goblin: 3 + 2 = 5, failure: 9.
    const result = resolveSave(demo, message(), context(4, 5, 8, 3));
    if (!result.ok) throw new Error(result.code);
    expect(result.outcome?.results).toEqual([
      {
        tokenId: LYRA.id,
        total: 13,
        isSuccess: true,
        damage: 4,
        damageApplied: 4,
        isBonusKnown: true,
        isAutomaticFailure: false,
        mode: "normal",
        reasons: [],
      },
      {
        tokenId: GOBLIN.id,
        total: 5,
        isSuccess: false,
        damage: 9,
        damageApplied: 7,
        isBonusKnown: true,
        isAutomaticFailure: false,
        mode: "normal",
        reasons: [],
      },
    ]);
    expect(hitPoints(result.state, LYRA.id)).toBe(8);
    expect(hitPoints(result.state, GOBLIN.id)).toBe(0);
    expect(result.state.rolls.slice(-3).map((roll) => roll.label)).toEqual([
      "Fireball: damage (fire)",
      "Lyra: Dexterity save, DC 13 (success)",
      "Goblin Scout: Dexterity save, DC 13 (failure)",
    ]);
    expect(result.state.revision).toBe(demo.revision + 1);
  });

  it("gives nothing on a success when the effect says so, and can leave the damage to the GM", () => {
    const result = resolveSave(
      demo,
      message({ onSuccess: "none", applyDamage: false }),
      context(4, 5, 8, 3),
    );
    if (!result.ok) throw new Error(result.code);
    expect(result.outcome?.results.map((item) => [item.damage, item.damageApplied])).toEqual([
      [0, null],
      [9, null],
    ]);
    expect(hitPoints(result.state, GOBLIN.id)).toBe(7);
  });

  it("rolls a save without damage, and counts an unknown bonus as +0", () => {
    const unknown: TableState = {
      ...demo,
      tokens: demo.tokens.map((item) => (item.id === GOBLIN.id ? { ...item, saves: null } : item)),
    };
    const result = resolveSave(
      unknown,
      message({ tokenIds: [GOBLIN.id], ability: "wis", damage: null }),
      context(13),
    );
    if (!result.ok) throw new Error(result.code);
    expect(result.outcome).toEqual({
      damageRoll: null,
      results: [
        {
          tokenId: GOBLIN.id,
          total: 13,
          isSuccess: true,
          damage: null,
          damageApplied: null,
          isBonusKnown: false,
          isAutomaticFailure: false,
          mode: "normal",
          reasons: [],
        },
      ],
    });
  });

  it("keeps the roll of a hidden token secret", () => {
    const result = resolveSave(
      demo,
      message({ tokenIds: [BOSS.id, GOBLIN.id] }),
      context(1, 1, 10, 10),
    );
    if (!result.ok) throw new Error(result.code);
    expect(result.state.rolls.slice(-3).map((roll) => roll.visibility)).toEqual([
      "public",
      "gm",
      "public",
    ]);
  });

  it("refuses an unknown token", () => {
    expect(
      resolveSave(demo, message({ tokenIds: ["00000000-0000-4000-8000-00000000dead"] }), context()),
    ).toEqual({ ok: false, code: "TOKEN_NOT_FOUND" });
  });
});

describe("resolveSave: conditions", () => {
  it("fails a stunned creature's Dexterity save without rolling", () => {
    const state: TableState = {
      ...demo,
      tokens: demo.tokens.map((item) =>
        item.id === GOBLIN.id ? { ...item, conditions: ["stunned" as const] } : item,
      ),
    };
    // Damage 3 + 3 = 6; only Lyra rolls (15 + 5 = 20, success): the goblin takes the full 6.
    const result = resolveSave(state, message(), context(3, 3, 15));
    if (!result.ok) throw new Error(result.code);
    expect(result.outcome!.results[1]).toMatchObject({
      isAutomaticFailure: true,
      isSuccess: false,
      damage: 6,
      reasons: ["fails: stunned"],
    });
    expect(result.state.rolls.some((roll) => roll.label.startsWith("Goblin Scout"))).toBe(false);
  });

  it("rolls a restrained creature's Dexterity save with disadvantage", () => {
    const state: TableState = {
      ...demo,
      tokens: demo.tokens.map((item) =>
        item.id === LYRA.id ? { ...item, conditions: ["restrained" as const] } : item,
      ),
    };
    // No damage. Lyra: 2d20kl1 = 15 and 4, 4 is kept: 4 + 5 = 9, failure.
    const result = resolveSave(
      state,
      message({ damage: null, tokenIds: [LYRA.id] }),
      context(15, 4),
    );
    if (!result.ok) throw new Error(result.code);
    expect(result.outcome!.results[0]).toMatchObject({
      mode: "disadvantage",
      total: 9,
      isSuccess: false,
    });
  });
});
