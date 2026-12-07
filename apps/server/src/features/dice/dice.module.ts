import { Module } from "@nestjs/common";
import { diceDatabaseProvider } from "./dice-database.js";
import { DiceController } from "./dice.controller.js";
import { DiceService } from "./dice.service.js";

/** Jets de dés libres, lancés par le serveur avec le moteur de dés de `@epiquest/rules`, et leur historique. */
@Module({
  controllers: [DiceController],
  providers: [DiceService, diceDatabaseProvider],
})
export class DiceModule {}
