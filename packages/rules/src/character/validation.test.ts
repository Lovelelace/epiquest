import { describe, expect, it } from "vitest";
import {
  type CharacterChoices,
  type CreationRules,
  pointBuyCost,
  validateCharacterChoices,
} from "./validation.js";

/** Valid level 1 high elf wizard. */
const rules: CreationRules = {
  skillChoice: {
    count: 2,
    options: ["arcana", "history", "insight", "investigation", "medicine", "religion"],
  },
  grantedSkills: ["perception", "insight", "religion"],
  expertiseCount: 0,
  subclass: { level: 2, options: ["evocation"] },
  abilityScoreImprovementLevels: [4, 8, 12, 16, 19],
  originBonuses: [
    { ability: "dex", amount: 2, source: "species" },
    { ability: "int", amount: 1, source: "species" },
  ],
  spellcasting: {
    progression: "full",
    cantripsKnown: 3,
    maxSpells: 6,
    spellList: [
      { index: "fire-bolt", level: 0 },
      { index: "light", level: 0 },
      { index: "mage-hand", level: 0 },
      { index: "prestidigitation", level: 0 },
      { index: "magic-missile", level: 1 },
      { index: "shield", level: 1 },
      { index: "misty-step", level: 2 },
      { index: "fireball", level: 3 },
    ],
  },
  rolledScores: null,
};

const valid: CharacterChoices = {
  level: 1,
  abilityMethod: "standard-array",
  baseAbilityScores: { str: 8, dex: 13, con: 14, int: 15, wis: 12, cha: 10 },
  abilityBonuses: rules.originBonuses,
  chosenSkills: ["arcana", "investigation"],
  expertise: [],
  subclass: null,
  cantrips: ["fire-bolt", "light", "mage-hand"],
  spells: ["magic-missile", "shield"],
};

function codes(
  choices: Partial<CharacterChoices>,
  overrides: Partial<CreationRules> = {},
): string[] {
  return validateCharacterChoices({ ...valid, ...choices }, { ...rules, ...overrides }).map(
    (error) => error.code,
  );
}

describe("validateCharacterChoices", () => {
  it("returns no error for valid choices", () => {
    expect(validateCharacterChoices(valid, rules)).toEqual([]);
  });

  it("returns English messages with the affected field", () => {
    const [error] = validateCharacterChoices({ ...valid, chosenSkills: ["arcana"] }, rules);
    expect(error).toEqual({
      code: "SKILL_COUNT",
      message: "Choose exactly 2 class skills (1 chosen).",
      path: "chosenSkills",
    });
  });

  describe("level", () => {
    it.each([0, 21, 1.5])("rejects level %s", (level) => {
      expect(codes({ level })).toEqual(["LEVEL_OUT_OF_RANGE"]);
    });
  });

  describe("ability scores", () => {
    it("accepts a point buy within budget", () => {
      const baseAbilityScores = { str: 8, dex: 14, con: 14, int: 15, wis: 12, cha: 8 };
      expect(codes({ abilityMethod: "point-buy", baseAbilityScores })).toEqual([]);
    });

    it("rejects a point buy over 27 points", () => {
      const baseAbilityScores = { str: 15, dex: 15, con: 15, int: 15, wis: 8, cha: 8 };
      expect(codes({ abilityMethod: "point-buy", baseAbilityScores })).toEqual([
        "POINT_BUY_OVER_BUDGET",
      ]);
    });

    it("rejects a score outside 8 to 15 with point buy", () => {
      const baseAbilityScores = { ...valid.baseAbilityScores, str: 7 };
      expect(codes({ abilityMethod: "point-buy", baseAbilityScores })).toEqual([
        "ABILITY_OUT_OF_RANGE",
      ]);
    });

    it("rejects a modified standard array", () => {
      const baseAbilityScores = { ...valid.baseAbilityScores, int: 16 };
      expect(codes({ baseAbilityScores })).toEqual(["STANDARD_ARRAY_MISMATCH"]);
    });

    it("accepts the scores rolled by the server, in any order", () => {
      const rolledScores = [10, 12, 15, 14, 13, 8];
      expect(codes({ abilityMethod: "rolled" }, { rolledScores })).toEqual([]);
    });

    it("rejects scores that are not the rolled ones", () => {
      expect(
        codes({ abilityMethod: "rolled" }, { rolledScores: [18, 18, 18, 18, 18, 18] }),
      ).toEqual(["ROLLED_SCORES_MISMATCH"]);
      expect(codes({ abilityMethod: "rolled" })).toEqual(["ROLLED_SCORES_MISMATCH"]);
    });

    it("rejects species bonuses that differ from the species", () => {
      const abilityBonuses = [{ ability: "int" as const, amount: 2, source: "species" as const }];
      expect(codes({ abilityBonuses })).toEqual(["ORIGIN_BONUSES_MISMATCH"]);
    });

    it("requires the improvement points earned at level 4", () => {
      expect(codes({ level: 4, subclass: "evocation" })).toEqual(["ABILITY_IMPROVEMENT_MISMATCH"]);
      const abilityBonuses = [
        ...rules.originBonuses,
        { ability: "int" as const, amount: 1, source: "ability-score-improvement" as const },
        { ability: "con" as const, amount: 1, source: "ability-score-improvement" as const },
      ];
      expect(codes({ level: 4, subclass: "evocation", abilityBonuses })).toEqual([]);
    });

    it("rejects an improvement before level 4", () => {
      const abilityBonuses = [
        ...rules.originBonuses,
        { ability: "int" as const, amount: 2, source: "ability-score-improvement" as const },
      ];
      expect(codes({ abilityBonuses })).toEqual(["ABILITY_IMPROVEMENT_MISMATCH"]);
    });

    it("rejects a final ability score above 20", () => {
      const improvement = {
        ability: "int" as const,
        amount: 2,
        source: "ability-score-improvement" as const,
      };
      const abilityBonuses = [...rules.originBonuses, improvement, improvement, improvement];
      expect(codes({ level: 12, subclass: "evocation", abilityBonuses })).toEqual([
        "ABILITY_ABOVE_MAXIMUM",
      ]);
    });
  });

  describe("skills", () => {
    it("rejects a skill not on the class list", () => {
      expect(codes({ chosenSkills: ["arcana", "stealth"] })).toEqual(["SKILL_NOT_ALLOWED"]);
    });

    it("rejects a skill already granted by the background", () => {
      expect(codes({ chosenSkills: ["arcana", "insight"] })).toEqual(["SKILL_DUPLICATE"]);
    });

    it("rejects a skill chosen twice", () => {
      expect(codes({ chosenSkills: ["arcana", "arcana"] })).toEqual(["SKILL_DUPLICATE"]);
    });
  });

  describe("expertise", () => {
    it("requires the number of expertise skills", () => {
      expect(codes({}, { expertiseCount: 2 })).toEqual(["EXPERTISE_COUNT"]);
      expect(codes({ expertise: ["arcana", "perception"] }, { expertiseCount: 2 })).toEqual([]);
    });

    it("rejects expertise on a non-proficient or duplicate skill", () => {
      expect(codes({ expertise: ["stealth"] }, { expertiseCount: 1 })).toEqual([
        "EXPERTISE_NOT_PROFICIENT",
      ]);
      expect(codes({ expertise: ["arcana", "arcana"] }, { expertiseCount: 2 })).toEqual([
        "EXPERTISE_NOT_PROFICIENT",
      ]);
    });
  });

  describe("subclass", () => {
    it("rejects a subclass before the set level", () => {
      expect(codes({ subclass: "evocation" })).toEqual(["SUBCLASS_TOO_EARLY"]);
    });

    it("requires a subclass from the set level", () => {
      expect(codes({ level: 2 })).toEqual(["SUBCLASS_REQUIRED"]);
    });

    it("rejects a subclass of another class", () => {
      expect(codes({ level: 2, subclass: "champion" })).toEqual(["SUBCLASS_NOT_ALLOWED"]);
    });
  });

  describe("spells", () => {
    it("requires the exact number of cantrips", () => {
      expect(codes({ cantrips: ["fire-bolt"] })).toEqual(["CANTRIP_COUNT"]);
    });

    it("rejects more spells than the maximum", () => {
      const spells = ["magic-missile", "shield", "a", "b", "c", "d", "e"];
      expect(codes({ spells })).toContain("SPELL_COUNT");
    });

    it("rejects a spell not on the class list", () => {
      expect(codes({ spells: ["cure-wounds"] })).toEqual(["SPELL_NOT_ALLOWED"]);
    });

    it("rejects a cantrip among spells, and vice versa", () => {
      expect(codes({ spells: ["light"] })).toEqual(["SPELL_NOT_ALLOWED"]);
      expect(codes({ cantrips: ["fire-bolt", "light", "shield"] })).toEqual(["SPELL_NOT_ALLOWED"]);
    });

    it("rejects a spell of a level without slots", () => {
      expect(codes({ spells: ["misty-step"] })).toEqual(["SPELL_LEVEL_TOO_HIGH"]);
      expect(codes({ level: 3, subclass: "evocation", spells: ["misty-step"] })).toEqual([]);
    });

    it("rejects a spell chosen twice", () => {
      expect(codes({ spells: ["shield", "shield"] })).toEqual(["SPELL_DUPLICATE"]);
    });

    it("rejects spells for a class that does not cast any", () => {
      expect(codes({}, { spellcasting: null })).toEqual(["NOT_A_SPELLCASTER"]);
      expect(codes({ cantrips: [], spells: [] }, { spellcasting: null })).toEqual([]);
    });
  });
});

describe("pointBuyCost", () => {
  it("adds up the cost of each score", () => {
    expect(pointBuyCost({ str: 15, dex: 15, con: 15, int: 8, wis: 8, cha: 8 })).toBe(27);
  });

  it("returns null for a score outside the table", () => {
    expect(pointBuyCost({ str: 16, dex: 8, con: 8, int: 8, wis: 8, cha: 8 })).toBeNull();
  });
});
