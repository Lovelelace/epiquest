import {
  diceRollRequestSchema,
  diceRollsQuerySchema,
  type DiceRoll,
  type DiceRollsPage,
} from "@epiquest/schemas";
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

  /**
   * Historique, du plus récent au plus ancien, page par page : `GET /dice/rolls?limit=20`, puis
   * `GET /dice/rolls?limit=20&before=<nextCursor>`.
   */
  @Get("rolls")
  recent(@Query() query: unknown): Promise<DiceRollsPage> {
    return this.dice.recent(parseOrReject(diceRollsQuerySchema, query, "Paramètres invalides."));
  }
}
