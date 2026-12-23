import { POINT_BUY_BUDGET, pointBuyCost } from "@epiquest/rules";
import { describe, expect, it } from "vitest";
import {
  adviceFor,
  BEST_SPECIES,
  CHARACTER_PRESETS,
  CLASS_GUIDES,
  CLASS_RANKING,
  classGuide,
  strongestAssignment,
  strongestPointBuy,
  suggestedSkills,
  suggestedSpells,
} from "./index.js";
import { draftWith, WIZARD_OPTIONS } from "./test-data.js";

const wizard = CLASS_GUIDES.wizard!;

describe("class help", () => {
  it("covers every class of the SRD with a rank and a species", () => {
    const classes = Object.keys(CLASS_GUIDES).sort();
    expect(classes).toHaveLength(12);
    expect(CLASS_RANKING.map((item) => item.slug).sort()).toEqual(classes);
    expect(Object.keys(BEST_SPECIES).sort()).toEqual(classes);
  });

  it("lists the six abilities once in each class's priority", () => {
    for (const guide of Object.values(CLASS_GUIDES)) {
      expect(new Set(guide.abilityPriority).size).toBe(6);
    }
  });

  it("gives every ready-made character a class with a guide", () => {
    for (const preset of CHARACTER_PRESETS) expect(classGuide(preset.class)).not.toBeNull();
  });
});

describe("suggestions", () => {
  it("spends no more than the point buy budget and favors the main ability", () => {
    const scores = strongestPointBuy(wizard, { dex: 2, int: 1 });
    expect(pointBuyCost(scores)).toBeLessThanOrEqual(POINT_BUY_BUDGET);
    expect(scores.int).toBe(15);
  });

  it("finds the same split as trying them all", () => {
    const scores = strongestPointBuy(CLASS_GUIDES.fighter!, { str: 2 });
    // Result of the exhaustive search, too slow for a phone, that this one replaced.
    expect(scores).toEqual({ str: 14, dex: 14, con: 14, int: 8, wis: 12, cha: 10 });
  });

  it("places each given value once", () => {
    const scores = strongestAssignment(wizard, [15, 14, 13, 12, 10, 8], {});
    expect(Object.values(scores).sort((a, b) => b - a)).toEqual([15, 14, 13, 12, 10, 8]);
    expect(scores.int).toBe(15);
  });

  it("only suggests what is on offer and not already granted", () => {
    const { chosenSkills } = suggestedSkills(wizard, WIZARD_OPTIONS);
    expect(chosenSkills).toHaveLength(2);
    expect(chosenSkills).not.toContain("insight");
    const { cantrips, spells } = suggestedSpells(wizard, WIZARD_OPTIONS, 2);
    const offered = WIZARD_OPTIONS.spellcasting!.spellList.map((spell) => spell.slug);
    expect(offered).toEqual(expect.arrayContaining([...cantrips, ...spells]));
  });
});

describe("advice for a step", () => {
  it("ranks the classes while none is chosen, then offers a whole build", () => {
    expect(adviceFor("class", draftWith(), null)?.build).toBeUndefined();
    expect(adviceFor("class", draftWith({ class: "wizard" }), null)?.build).toEqual({
      label: "Apply the strongest wizard build",
      species: BEST_SPECIES.wizard!.species,
    });
  });

  it("selects point buy before giving its scores", () => {
    const advice = adviceFor("abilities", draftWith({ class: "wizard" }), WIZARD_OPTIONS);
    expect(advice?.action?.updates[0]).toEqual({ choices: { abilityMethod: "point-buy" } });
    expect(advice?.action?.updates).toHaveLength(2);
  });

  it("has nothing to say about skills before the options are known", () => {
    expect(adviceFor("skills", draftWith({ class: "wizard" }), null)).toBeNull();
  });
});
