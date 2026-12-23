import { describe, expect, it, vi } from "vitest";
import {
  applyPreset,
  CHARACTER_PRESETS,
  choicesClearedBy,
  clearedChoices,
  CREATION_STEPS,
  firstIncompleteStep,
  reviewRows,
} from "./index.js";
import { draftWith, WIZARD_OPTIONS } from "./test-data.js";

const origin = { species: "high-elf", class: "wizard", background: "acolyte" };
const scores = { str: 8, dex: 14, con: 14, int: 15, wis: 12, cha: 8 };
const complete = {
  ...origin,
  baseAbilityScores: scores,
  chosenSkills: ["arcana", "history"] as ("arcana" | "history")[],
  equipment: [0],
  cantrips: ["light", "fire-bolt"],
  spells: ["shield", "sleep"],
  name: "Elowen",
};

const missing = (id: string, draft = draftWith(), options = WIZARD_OPTIONS) =>
  CREATION_STEPS.find((step) => step.id === id)?.missing(draft, options);

describe("creation steps", () => {
  it("starts at the species and ends complete", () => {
    expect(firstIncompleteStep(draftWith(), null)).toBe(0);
    expect(firstIncompleteStep(draftWith(complete), WIZARD_OPTIONS)).toBeNull();
  });

  it("says how many choices are missing", () => {
    expect(missing("skills")).toBe("Choose 2 more class skills to continue.");
    expect(missing("skills", draftWith({ chosenSkills: ["arcana"] }))).toBe(
      "Choose 1 more class skill to continue.",
    );
    expect(missing("spells", draftWith({ cantrips: ["light", "fire-bolt"] }))).toBe(
      "Choose 2 more 1st-level spells to continue.",
    );
  });

  it("asks for the origin before the choices that depend on it", () => {
    const skills = CREATION_STEPS.find((step) => step.id === "skills");
    expect(skills?.missing(draftWith(), null)).toBe(
      "Choose a species, a class and a background first.",
    );
  });
});

describe("choices cleared by a change of origin", () => {
  it("warns only when something would be lost", () => {
    expect(choicesClearedBy("class", draftWith(origin))).toBeNull();
    expect(choicesClearedBy("class", draftWith(complete))).toBe(
      "your skills, subclass, spells and equipment",
    );
  });

  it("names what the server cleared", () => {
    const after = draftWith({ ...origin, class: "fighter" });
    expect(clearedChoices(draftWith(complete), after)).toMatch(/^The class changed: your skills/);
    expect(clearedChoices(after, after)).toBeNull();
  });
});

describe("ready-made character", () => {
  it("saves the origin, then the scores, then every other step from what they allow", async () => {
    const updateDraft = vi.fn(async () => draftWith());
    const { spellcasting } = WIZARD_OPTIONS;
    // As the server does: without scores, a wizard prepares a single spell.
    const getCreationOptions = vi
      .fn(async () => WIZARD_OPTIONS)
      .mockResolvedValueOnce({
        ...WIZARD_OPTIONS,
        spellcasting: spellcasting && { ...spellcasting, maxSpells: 1 },
      });
    const mage = CHARACTER_PRESETS.find((preset) => preset.id === "mage")!;
    await applyPreset({ updateDraft, getCreationOptions }, "draft", mage);
    expect(updateDraft).toHaveBeenCalledTimes(3);
    expect(updateDraft).toHaveBeenNthCalledWith(1, "draft", {
      choices: { ...origin, abilityMethod: "point-buy" },
    });
    expect(updateDraft).toHaveBeenNthCalledWith(2, "draft", {
      choices: { baseAbilityScores: expect.objectContaining({ int: 15 }) },
    });
    expect(updateDraft).toHaveBeenNthCalledWith(3, "draft", {
      step: "summary",
      choices: expect.objectContaining({ spells: [expect.any(String), expect.any(String)] }),
    });
  });
});

describe("summary of the choices", () => {
  it("writes each choice with its name, and leaves the missing ones empty", () => {
    const names = { wizard: "Wizard", "high-elf": "High Elf" };
    const rows = Object.fromEntries(
      reviewRows(draftWith({ ...complete, spells: [], cantrips: [] }), WIZARD_OPTIONS, names).map(
        ({ step, value }) => [step, value],
      ),
    );
    expect(rows).toMatchObject({
      species: "High Elf",
      class: "Wizard",
      background: "acolyte",
      skills: "Arcana, History",
      equipment: "1 × Quarterstaff",
      spells: null,
    });
  });
});
