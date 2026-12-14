import { parseDiceExpression } from "@epiquest/rules";
import { z } from "zod";

/**
 * Dice expression in the dice engine notation (`2d6`, `1d8 + 3`, `4d4 + 2d4 - 1`, `2d20kh1`…).
 * It is validated by the engine's own parser: what passes here is exactly what the engine can
 * roll.
 */
export const diceNotationSchema = z.string().superRefine((value, context) => {
  try {
    parseDiceExpression(value);
  } catch (error) {
    context.addIssue({
      code: "custom",
      message:
        error instanceof Error
          ? `Invalid dice expression: ${error.message}`
          : "Invalid dice expression (examples: 2d6, 1d8 + 3)",
    });
  }
});

export type DiceNotation = z.infer<typeof diceNotationSchema>;
