import { Module } from "@nestjs/common";
import { DiceController } from "./dice.controller.js";
import { DiceService } from "./dice.service.js";

/** Jets de dés libres, lancés par le serveur avec le moteur de dés de `@epiquest/rules`. */
@Module({
  controllers: [DiceController],
  providers: [DiceService],
})
export class DiceModule {}
