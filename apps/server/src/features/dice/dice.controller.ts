import { diceRollRequestSchema, diceRollsQuerySchema, type DiceRoll } from "@epiquest/schemas";
import { Body, Controller, Get, Post, Query } from "@nestjs/common";
import { parseOrReject } from "../../shared/validation/parse-or-reject.js";
import { DiceService } from "./dice.service.js";

@Controller("dice")
export class DiceController {
  constructor(private readonly dice: DiceService) {}

  /** Lance un jet et l'enregistre : `{ "expression": "2d6 + 3", "label": "Dégâts" }`. */
  @Post("rolls")
  roll(@Body() body: unknown): Promise<DiceRoll> {
    return this.dice.roll(parseOrReject(diceRollRequestSchema, body, "Demande de jet invalide."));
  }

  /** Derniers jets, du plus récent au plus ancien : `GET /dice/rolls?limit=20`. */
  @Get("rolls")
  recent(@Query() query: unknown): Promise<DiceRoll[]> {
    return this.dice.recent(parseOrReject(diceRollsQuerySchema, query, "Paramètres invalides."));
  }
}
