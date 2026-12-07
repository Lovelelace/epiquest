import { DiceEvaluationError, DiceSyntaxError, rollDice, type RollDie } from "@epiquest/rules";
import type { DiceGroupRoll } from "@epiquest/schemas";

/** Résultat d'un jet, avant d'être daté et rangé dans l'historique de la table. */
export interface DiceOutcome {
  /** Forme canonique de l'expression : `2D20KH1+5` devient `2d20kh1 + 5`. */
  expression: string;
  total: number;
  /** Chaque groupe de dés : valeurs, relances, dés gardés, sous-total. */
  groups: DiceGroupRoll[];
  /** Détail lisible : `2d20kh1 [15, (9)] + 5 = 20`. */
  detail: string;
}

export type DiceRollResult = { ok: true; outcome: DiceOutcome } | { ok: false; message: string };

/** Interface du moteur de dés vue par la table (ARCH-14). */
export interface DiceRoller {
  /** Lance l'expression, ou explique pourquoi elle n'est pas valide. */
  roll(expression: string): DiceRollResult;
}

export const DICE_ROLLER = Symbol("DICE_ROLLER");

/**
 * Lance les jets de la table avec le moteur de dés de `@epiquest/rules`, comme `POST /dice/rolls` :
 * toute la notation (`2d20kh1 + 5`, `4d6kh3`, `2d6ro2`…), dés tirés par le serveur (SEC-02).
 */
export class EngineDiceRoller implements DiceRoller {
  constructor(private readonly rollDie: RollDie) {}

  roll(expression: string): DiceRollResult {
    try {
      const { expression: canonical, total, groups, detail } = rollDice(expression, this.rollDie);
      return { ok: true, outcome: { expression: canonical, total, groups, detail } };
    } catch (error) {
      // Le message du moteur dit ce qui ne va pas (« Le dé d7 n'existe pas… »).
      if (error instanceof DiceSyntaxError || error instanceof DiceEvaluationError) {
        return { ok: false, message: error.message };
      }
      throw error;
    }
  }
}
