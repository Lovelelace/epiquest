import { describe, expect, it } from "vitest";
import {
  diceRollRequestSchema,
  diceRollsPageSchema,
  diceRollsQuerySchema,
  MAX_DICE_ROLLS_PAGE,
  MAX_ROLL_LABEL_LENGTH,
} from "./dice-rolls.js";

describe("diceRollRequestSchema", () => {
  it("accepts an expression alone or with a label", () => {
    expect(diceRollRequestSchema.parse({ expression: "2d6+3" })).toEqual({ expression: "2d6+3" });
    expect(diceRollRequestSchema.parse({ expression: "1d20", label: "  Attack " })).toEqual({
      expression: "1d20",
      label: "Attack",
    });
  });

  it.each([
    { expression: "" },
    { expression: "1".repeat(201) },
    { expression: 12 },
    { expression: "1d20", label: "" },
    { expression: "1d20", label: "x".repeat(MAX_ROLL_LABEL_LENGTH + 1) },
  ])("rejects %j", (request) => {
    expect(diceRollRequestSchema.safeParse(request).success).toBe(false);
  });
});

describe("diceRollsQuerySchema", () => {
  it("gives 20 rolls by default and reads the number from the request", () => {
    expect(diceRollsQuerySchema.parse({})).toEqual({ limit: 20 });
    expect(diceRollsQuerySchema.parse({ limit: "5" })).toEqual({ limit: 5 });
  });

  it.each(["0", "-1", "2.5", "abc", String(MAX_DICE_ROLLS_PAGE + 1)])(
    "rejects limit=%s",
    (limit) => {
      expect(diceRollsQuerySchema.safeParse({ limit }).success).toBe(false);
    },
  );
});

describe("history pages", () => {
  const id = "0f8e2a1c-5b3d-4c6e-9f7a-1b2c3d4e5f60";

  it("reads the next page cursor", () => {
    expect(diceRollsQuerySchema.parse({ before: id })).toEqual({ limit: 20, before: id });
    expect(diceRollsQuerySchema.safeParse({ before: "abc" }).success).toBe(false);
  });

  it("accepts an empty page or a last page", () => {
    expect(diceRollsPageSchema.parse({ rolls: [], nextCursor: null })).toEqual({
      rolls: [],
      nextCursor: null,
    });
    expect(diceRollsPageSchema.safeParse({ rolls: [], nextCursor: "abc" }).success).toBe(false);
  });
});
