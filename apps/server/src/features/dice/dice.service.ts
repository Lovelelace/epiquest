import { DiceEvaluationError, DiceSyntaxError, rollDice, type RollDie } from "@epiquest/rules";
import type { DiceRoll, DiceRollRequest } from "@epiquest/schemas";
import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { ROLL_DIE } from "../../shared/random/random.module.js";

/**
 * Jets de dés libres. Le serveur fait autorité (SEC-01, SEC-02) : il reçoit une expression et
 * tire lui-même les dés avec un générateur sûr.
 */
@Injectable()
export class DiceService {
  constructor(@Inject(ROLL_DIE) private readonly rollDie: RollDie) {}

  roll(request: DiceRollRequest): DiceRoll {
    try {
      const { expression, total, groups, detail } = rollDice(request.expression, this.rollDie);
      return {
        expression,
        label: request.label ?? null,
        total,
        groups,
        detail,
        rolledAt: new Date().toISOString(),
      };
    } catch (error) {
      if (error instanceof DiceSyntaxError || error instanceof DiceEvaluationError) {
        // Format uniforme (CODE-17), avec la position pour surligner l'erreur dans la saisie.
        throw new BadRequestException({
          code: error.code,
          message: error.message,
          details: { ...error.details, span: error.span },
        });
      }
      throw error;
    }
  }
}
