import type { DiceGroupRoll } from "@epiquest/schemas";
import { describe, expect, it } from "vitest";
import {
  EMPTY_POOL,
  MAX_TRAY_DICE,
  buildExpression,
  canAddDie,
  canUseAdvantage,
  physicalKinds,
  physicalResults,
  plannedGroups,
  type DicePool,
} from "./palette";

const pool = (dice: Partial<DicePool>): DicePool => ({ ...EMPTY_POOL, ...dice });

function group(sides: number, rolls: number[], kept = rolls.map(() => true)): DiceGroupRoll {
  return {
    count: rolls.length,
    sides,
    rolls,
    rerolledFrom: rolls.map(() => null),
    kept,
    subtotal: 0,
    span: { start: 0, end: 1 },
  };
}

describe("buildExpression", () => {
  it("écrit les dés dans l'ordre de la palette, puis le bonus", () => {
    expect(buildExpression(pool({ 20: 1, 6: 2 }), 3, "normal")).toBe("2d6 + 1d20 + 3");
    expect(buildExpression(pool({ 8: 1 }), -2, "normal")).toBe("1d8 - 2");
    expect(buildExpression(pool({ 100: 1 }), 0, "normal")).toBe("1d100");
  });

  it("lance 2d20 et garde le meilleur ou le pire", () => {
    expect(buildExpression(pool({ 20: 1 }), 5, "advantage")).toBe("2d20kh1 + 5");
    expect(buildExpression(pool({ 20: 1, 4: 1 }), 0, "disadvantage")).toBe("1d4 + 2d20kl1");
  });

  it("ignore l'avantage sans exactement un d20", () => {
    expect(canUseAdvantage(pool({ 20: 2 }))).toBe(false);
    expect(buildExpression(pool({ 20: 2 }), 0, "advantage")).toBe("2d20");
    expect(buildExpression(pool({ 6: 1 }), 0, "advantage")).toBe("1d6");
  });

  it("reste vide sans dé", () => {
    expect(buildExpression(EMPTY_POOL, 4, "normal")).toBe("");
  });
});

describe("physicalKinds", () => {
  it("lance un d100 comme deux d10, et l'avantage avec deux d20", () => {
    expect(physicalKinds(plannedGroups(pool({ 100: 1, 20: 1 }), "advantage"))).toEqual([
      20,
      20,
      "pct",
      10,
    ]);
  });
});

describe("canAddDie", () => {
  it(`refuse au-delà de ${MAX_TRAY_DICE} dés physiques`, () => {
    expect(canAddDie(pool({ 6: MAX_TRAY_DICE - 1 }), 6, "normal")).toBe(true);
    expect(canAddDie(pool({ 6: MAX_TRAY_DICE }), 4, "normal")).toBe(false);
    expect(canAddDie(pool({ 6: MAX_TRAY_DICE - 1 }), 100, "normal")).toBe(false);
  });
});

describe("physicalResults", () => {
  it("donne la face du haut de chaque dé physique", () => {
    const planned = plannedGroups(pool({ 20: 1, 100: 1 }), "advantage");
    expect(physicalResults(planned, [group(20, [15, 9], [true, false]), group(100, [37])])).toEqual(
      [
        { kind: 20, label: "15", kept: true },
        { kind: 20, label: "9", kept: false },
        { kind: "pct", label: "30", kept: true },
        { kind: 10, label: "7", kept: true },
      ],
    );
  });

  it("lit 100 comme « 00 » et « 0 »", () => {
    expect(physicalResults(plannedGroups(pool({ 100: 1 }), "normal"), [group(100, [100])])).toEqual(
      [
        { kind: "pct", label: "00", kept: true },
        { kind: 10, label: "0", kept: true },
      ],
    );
  });

  it("renvoie null si le serveur n'a pas lancé les dés prévus", () => {
    const planned = plannedGroups(pool({ 6: 2 }), "normal");
    expect(physicalResults(planned, [group(6, [3])])).toBeNull();
    expect(physicalResults(planned, [group(8, [3, 4])])).toBeNull();
    expect(physicalResults(planned, [])).toBeNull();
  });
});
