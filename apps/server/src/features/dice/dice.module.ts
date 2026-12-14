import { Module } from "@nestjs/common";
import { diceDatabaseProvider } from "./dice-database.js";
import { DiceController } from "./dice.controller.js";
import { DiceService } from "./dice.service.js";

/** Free dice rolls, made by the server with the dice engine from `@epiquest/rules`, and their history. */
@Module({
  controllers: [DiceController],
  providers: [DiceService, diceDatabaseProvider],
})
export class DiceModule {}
