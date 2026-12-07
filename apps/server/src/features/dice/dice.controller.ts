import { diceRollRequestSchema, type DiceRoll } from "@epiquest/schemas";
import { Body, Controller, Post } from "@nestjs/common";
import { parseOrReject } from "../../shared/validation/parse-or-reject.js";
import { DiceService } from "./dice.service.js";

@Controller("dice")
export class DiceController {
  constructor(private readonly dice: DiceService) {}

  /** Lance un jet : `{ "expression": "2d6 + 3", "label": "Dégâts" }`. */
  @Post("rolls")
  roll(@Body() body: unknown): DiceRoll {
    return this.dice.roll(parseOrReject(diceRollRequestSchema, body, "Demande de jet invalide."));
  }
}
