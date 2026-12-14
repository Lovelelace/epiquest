import { describe, expect, it } from "vitest";
import { type ArmorClassInput, armorClass } from "./armor-class.js";
import { CHAIN_MAIL, LEATHER, SCALE_MAIL } from "./test-helpers.js";

function modifiers(dex: number, con = 0, wis = 0): ArmorClassInput["modifiers"] {
  return { str: 0, dex, con, int: 0, wis, cha: 0 };
}

const base: ArmorClassInput = {
  modifiers: modifiers(0),
  armor: null,
  hasShield: false,
  unarmoredDefense: null,
  bonuses: [],
};

describe("armorClass", () => {
  it("is 10 + Dexterity without armor", () => {
    expect(armorClass({ ...base, modifiers: modifiers(3) })).toBe(13);
  });

  it("adds full Dexterity in light armor", () => {
    expect(armorClass({ ...base, modifiers: modifiers(4), armor: LEATHER })).toBe(15);
  });

  it("caps Dexterity at +2 in medium armor", () => {
    expect(armorClass({ ...base, modifiers: modifiers(4), armor: SCALE_MAIL })).toBe(16);
  });

  it("ignores Dexterity in heavy armor, even when negative", () => {
    expect(armorClass({ ...base, modifiers: modifiers(-1), armor: CHAIN_MAIL })).toBe(16);
    expect(armorClass({ ...base, modifiers: modifiers(3), armor: CHAIN_MAIL })).toBe(16);
  });

  it("adds +2 with a shield", () => {
    expect(armorClass({ ...base, armor: CHAIN_MAIL, hasShield: true })).toBe(18);
  });

  it("keeps the best base formula without stacking (barbarian)", () => {
    const barbarian = { ability: "con" as const, allowsShield: true };
    expect(
      armorClass({
        ...base,
        modifiers: modifiers(2, 3),
        unarmoredDefense: barbarian,
        hasShield: true,
      }),
    ).toBe(17);
    expect(armorClass({ ...base, modifiers: modifiers(2, -1), unarmoredDefense: barbarian })).toBe(
      12,
    );
  });

  it("does not apply Unarmored Defense while wearing armor", () => {
    const barbarian = { ability: "con" as const, allowsShield: true };
    expect(
      armorClass({
        ...base,
        modifiers: modifiers(2, 3),
        armor: LEATHER,
        unarmoredDefense: barbarian,
      }),
    ).toBe(13);
  });

  it("loses the monk's Unarmored Defense with a shield", () => {
    const monk = { ability: "wis" as const, allowsShield: false };
    expect(armorClass({ ...base, modifiers: modifiers(3, 0, 2), unarmoredDefense: monk })).toBe(15);
    expect(
      armorClass({
        ...base,
        modifiers: modifiers(3, 0, 2),
        unarmoredDefense: monk,
        hasShield: true,
      }),
    ).toBe(15);
  });

  it('adds an "armored" bonus only when armor is worn', () => {
    const defense = [{ source: "fighting-style-defense", amount: 1, requiresArmor: true }];
    expect(armorClass({ ...base, bonuses: defense })).toBe(10);
    expect(armorClass({ ...base, armor: CHAIN_MAIL, bonuses: defense })).toBe(17);
  });

  it("stacks bonuses from different sources", () => {
    const bonuses = [
      { source: "fighting-style-defense", amount: 1, requiresArmor: true },
      { source: "ring-of-protection", amount: 1, requiresArmor: false },
    ];
    expect(armorClass({ ...base, armor: CHAIN_MAIL, hasShield: true, bonuses })).toBe(20);
  });
});
