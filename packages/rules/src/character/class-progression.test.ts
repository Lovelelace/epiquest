import { describe, expect, it } from "vitest";
import {
  cantripsKnown,
  CLASS_PROGRESSIONS,
  classProgression,
  expertiseCount,
  MAX_SUPPORTED_LEVEL,
  maxSpells,
} from "./class-progression.js";

const SRD_CLASSES = [
  "barbarian",
  "bard",
  "cleric",
  "druid",
  "fighter",
  "monk",
  "paladin",
  "ranger",
  "rogue",
  "sorcerer",
  "warlock",
  "wizard",
];

describe("class progression", () => {
  it("describes the 12 SRD classes", () => {
    expect(Object.keys(CLASS_PROGRESSIONS).sort()).toEqual(SRD_CLASSES);
  });

  it.each(SRD_CLASSES)("%s: features and spells described for each level from 1 to 5", (index) => {
    const progression = classProgression(index);
    for (let level = 1; level <= MAX_SUPPORTED_LEVEL; level += 1) {
      expect(progression.features[level], `level ${level}`).toBeDefined();
    }
    if (progression.spellcasting) {
      expect(progression.spellcasting.cantripsKnown).toHaveLength(MAX_SUPPORTED_LEVEL);
    }
    expect(progression.abilityScoreImprovementLevels).toContain(4);
  });

  it("rejects an unknown class", () => {
    expect(() => classProgression("artificer")).toThrow(RangeError);
  });
});

describe("maxSpells", () => {
  it("gives the number of known spells from the table", () => {
    const sorcerer = classProgression("sorcerer").spellcasting!;
    expect(maxSpells(sorcerer, 1, 3)).toBe(2);
    expect(maxSpells(sorcerer, 5, 3)).toBe(6);
  });

  it("computes prepared spells: modifier + level", () => {
    const cleric = classProgression("cleric").spellcasting!;
    expect(maxSpells(cleric, 1, 3)).toBe(4);
    expect(maxSpells(cleric, 1, -1)).toBe(1);
  });

  it("computes paladin prepared spells: modifier + half the level, none at level 1", () => {
    const paladin = classProgression("paladin").spellcasting!;
    expect(maxSpells(paladin, 1, 3)).toBe(0);
    expect(maxSpells(paladin, 5, 3)).toBe(5);
  });

  it("rejects a level above 5", () => {
    expect(() => maxSpells(classProgression("wizard").spellcasting!, 6, 3)).toThrow(RangeError);
  });
});

describe("cantripsKnown and expertiseCount", () => {
  it("follows the cantrip table", () => {
    const wizard = classProgression("wizard").spellcasting!;
    expect(cantripsKnown(wizard, 1)).toBe(3);
    expect(cantripsKnown(wizard, 4)).toBe(4);
  });

  it("accumulates expertise gained up to the level", () => {
    expect(expertiseCount(classProgression("rogue"), 1)).toBe(2);
    expect(expertiseCount(classProgression("bard"), 2)).toBe(0);
    expect(expertiseCount(classProgression("bard"), 3)).toBe(2);
  });
});
