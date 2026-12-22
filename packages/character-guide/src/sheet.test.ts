import type { Character, CharacterRoll, LevelUpOptions } from "@epiquest/schemas";
import { describe, expect, it } from "vitest";
import { improvementBonuses, maxSpellsAfterLevelUp, refusalDetails } from "./level-up.js";
import { describeRoll, spellSlotCounts } from "./sheet.js";

/** Only what these functions read. */
const caster = (slug: string, slots: object, state: object = {}) =>
  ({
    class: { slug, name: slug },
    statistics: { spellcasting: { ability: "int", slots }, abilityScores: { int: 15, dex: 14 } },
    state: { spellSlotsUsed: [], pactSlotsUsed: 0, ...state },
  }) as unknown as Character;

describe("spellSlotCounts", () => {
  it("counts what is left at each level", () => {
    const wizard = caster("wizard", { slots: [4, 2], pact: null }, { spellSlotsUsed: [1] });
    expect(spellSlotCounts(wizard)).toEqual([
      { slot: 1, label: "Level 1", total: 4, left: 3 },
      { slot: 2, label: "Level 2", total: 2, left: 2 },
    ]);
  });

  it("names the level of Pact Magic", () => {
    const pact = { count: 2, slotLevel: 2 };
    const warlock = caster("warlock", { slots: [], pact }, { pactSlotsUsed: 2 });
    expect(spellSlotCounts(warlock)).toEqual([
      { slot: "pact", label: "Pact Magic (level 2)", total: 2, left: 0 },
    ]);
  });
});

describe("describeRoll", () => {
  it("does not tell the result of a hidden roll", () => {
    const roll = { label: "Stealth", total: null, detail: null } as CharacterRoll;
    expect(describeRoll(roll)).toBe("Stealth: hidden roll made, only the GM sees the result.");
  });
});

describe("Leveling up", () => {
  const options = { maxSpells: 6 } as LevelUpOptions;

  it("grants a prepared spell when the improvement raises the modifier", () => {
    const wizard = caster("wizard", { slots: [4], pact: null });
    const pair = improvementBonuses("pair", "int", "dex");
    expect(maxSpellsAfterLevelUp(wizard, options, pair)).toBe(7);
    expect(maxSpellsAfterLevelUp(wizard, options, improvementBonuses("single", "dex", "int"))).toBe(
      6,
    );
    // A sorcerer knows a fixed number of spells.
    expect(maxSpellsAfterLevelUp(caster("sorcerer", { slots: [4] }), options, pair)).toBe(6);
  });

  it("reads the rules not met", () => {
    expect(refusalDetails([{ message: "Choose a subclass." }, null, {}])).toBe(
      "Choose a subclass.",
    );
    expect(refusalDetails(undefined)).toBe("");
  });
});
