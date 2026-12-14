import { describe, expect, it } from "vitest";
import { joinParagraphs, mapMonster, toSize } from "./mappers.js";

describe("joinParagraphs", () => {
  it("separates paragraphs with a blank line", () => {
    expect(joinParagraphs(["One.", "Two."])).toBe("One.\n\nTwo.");
  });

  it("returns an empty string without a description", () => {
    expect(joinParagraphs(undefined)).toBe("");
  });
});

describe("toSize", () => {
  it("converts the source size to the database enum", () => {
    expect(toSize("Gargantuan")).toBe("gargantuan");
  });

  it("rejects an unknown size", () => {
    expect(() => toSize("Colossal")).toThrow(/Colossal/);
  });
});

describe("mapMonster", () => {
  it("keeps the first armor class and a fractional challenge rating", () => {
    const kobold = {
      index: "kobold",
      name: "Kobold",
      size: "Small",
      type: "humanoid",
      challenge_rating: 0.125,
      armor_class: [{ value: 12 }, { value: 14 }],
      hit_points: 5,
      actions: [],
    };
    expect(mapMonster(kobold)).toMatchObject({
      slug: "kobold",
      size: "small",
      challengeRating: 0.125,
      armorClass: 12,
      hitPoints: 5,
      raw: kobold,
    });
  });
});
