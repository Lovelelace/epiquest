import type { RollDie } from "@epiquest/rules";
import { Global, Module } from "@nestjs/common";
import { randomInt } from "node:crypto";

/** Injection token for die rolling: `@Inject(ROLL_DIE) private readonly rollDie: RollDie`. */
export const ROLL_DIE = Symbol("ROLL_DIE");

/**
 * Server-side die roll with a cryptographically secure generator (SEC-02). The dice engine
 * (`rollDice`) uses it for every die: free rolls, table rolls and character rolls.
 */
export const cryptoRollDie: RollDie = (sides) => randomInt(1, sides + 1);

@Global()
@Module({
  providers: [{ provide: ROLL_DIE, useValue: cryptoRollDie }],
  exports: [ROLL_DIE],
})
export class RandomModule {}
