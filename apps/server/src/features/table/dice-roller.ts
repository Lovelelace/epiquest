import { DiceEvaluationError, DiceSyntaxError, rollDice, type RollDie } from "@epiquest/rules";
import type { DiceGroupRoll } from "@epiquest/schemas";

/** Outcome of a roll, before it is dated and stored in the table's history. */
export interface DiceOutcome {
  /** Canonical form of the expression: `2D20KH1+5` becomes `2d20kh1 + 5`. */
  expression: string;
  total: number;
  /** Each dice group: values, rerolls, kept dice, subtotal. */
  groups: DiceGroupRoll[];
  /** Readable breakdown: `2d20kh1 [15, (9)] + 5 = 20`. */
  detail: string;
}

export type DiceRollResult = { ok: true; outcome: DiceOutcome } | { ok: false; message: string };

/** Dice engine interface as seen by the table (ARCH-14). */
export interface DiceRoller {
  /** Rolls the expression, or explains why it is not valid. */
  roll(expression: string): DiceRollResult;
}

export const DICE_ROLLER = Symbol("DICE_ROLLER");

/**
 * Makes the table's rolls with the dice engine from `@epiquest/rules`, like `POST /dice/rolls`:
 * the full notation (`2d20kh1 + 5`, `4d6kh3`, `2d6ro2`…), dice rolled by the server (SEC-02).
 */
export class EngineDiceRoller implements DiceRoller {
  constructor(private readonly rollDie: RollDie) {}

  roll(expression: string): DiceRollResult {
    try {
      const { expression: canonical, total, groups, detail } = rollDice(expression, this.rollDie);
      return { ok: true, outcome: { expression: canonical, total, groups, detail } };
    } catch (error) {
      // The engine's message says what is wrong ("The d7 die does not exist…").
      if (error instanceof DiceSyntaxError || error instanceof DiceEvaluationError) {
        return { ok: false, message: error.message };
      }
      throw error;
    }
  }
}
