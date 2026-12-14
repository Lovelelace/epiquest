import { deriveStatistics, type CharacterBuild } from "@epiquest/rules";
import { describe, expect, it } from "vitest";
import {
  characterActionSchema,
  characterDraftUpdateSchema,
  derivedStatisticsSchema,
  draftChoicesSchema,
  EMPTY_DRAFT_CHOICES,
  levelUpRequestSchema,
} from "./characters.js";

const build: CharacterBuild = {
  level: 1,
  classData: {
    index: "wizard",
    hitDie: 6,
    savingThrows: ["int", "wis"],
    spellcasting: { ability: "int", progression: "full" },
    unarmoredDefense: null,
  },
  species: { index: "high-elf", speed: 30, hitPointBonusPerLevel: 0 },
  baseAbilityScores: { str: 8, dex: 13, con: 14, int: 15, wis: 12, cha: 10 },
  abilityBonuses: [],
  skillProficiencies: ["arcana"],
  skillExpertise: [],
  hitPointGains: [],
  armor: null,
  hasShield: false,
  armorClassBonuses: [],
  carriedWeight: 10,
};

describe("character contracts", () => {
  it("describes exactly the output of the rules engine", () => {
    const statistics = deriveStatistics(build);
    expect(derivedStatisticsSchema.parse(statistics)).toEqual(statistics);
  });

  it("accepts an empty draft", () => {
    expect(draftChoicesSchema.parse(EMPTY_DRAFT_CHOICES)).toEqual(EMPTY_DRAFT_CHOICES);
  });

  it("rejects an unknown skill in a draft", () => {
    const result = characterDraftUpdateSchema.safeParse({ choices: { chosenSkills: ["cooking"] } });
    expect(result.success).toBe(false);
  });

  it("rejects zero damage", () => {
    expect(characterActionSchema.safeParse({ type: "damage", amount: 0 }).success).toBe(false);
    expect(characterActionSchema.safeParse({ type: "damage", amount: 5 }).success).toBe(true);
  });

  it("fills a level-up request with empty lists", () => {
    expect(levelUpRequestSchema.parse({ hitPointMethod: "average" })).toEqual({
      hitPointMethod: "average",
      abilityScoreImprovement: [],
      expertise: [],
      cantrips: [],
    });
  });
});
