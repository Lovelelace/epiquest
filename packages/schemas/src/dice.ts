import { parseDiceExpression } from "@epiquest/rules";
import { z } from "zod";

/**
 * Expression de dés dans la notation du moteur de dés (`2d6`, `1d8 + 3`, `4d4 + 2d4 - 1`,
 * `2d20kh1`…). Elle est validée par l'analyseur du moteur lui-même : ce qui passe ici est
 * exactement ce que le moteur sait lancer.
 */
export const diceNotationSchema = z.string().superRefine((value, context) => {
  try {
    parseDiceExpression(value);
  } catch (error) {
    context.addIssue({
      code: "custom",
      message:
        error instanceof Error
          ? `Expression de dés invalide : ${error.message}`
          : "Expression de dés invalide (exemples : 2d6, 1d8 + 3)",
    });
  }
});

export type DiceNotation = z.infer<typeof diceNotationSchema>;
