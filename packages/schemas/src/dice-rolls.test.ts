import { describe, expect, it } from "vitest";
import { diceRollRequestSchema, MAX_ROLL_LABEL_LENGTH } from "./dice-rolls.js";

describe("diceRollRequestSchema", () => {
  it("accepte une expression seule ou avec un libellé", () => {
    expect(diceRollRequestSchema.parse({ expression: "2d6+3" })).toEqual({ expression: "2d6+3" });
    expect(diceRollRequestSchema.parse({ expression: "1d20", label: "  Attaque " })).toEqual({
      expression: "1d20",
      label: "Attaque",
    });
  });

  it.each([
    { expression: "" },
    { expression: "1".repeat(201) },
    { expression: 12 },
    { expression: "1d20", label: "" },
    { expression: "1d20", label: "x".repeat(MAX_ROLL_LABEL_LENGTH + 1) },
  ])("refuse %j", (request) => {
    expect(diceRollRequestSchema.safeParse(request).success).toBe(false);
  });
});
