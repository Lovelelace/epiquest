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

  /** Makes a roll and stores it: `{ "expression": "2d6 + 3", "label": "Damage" }`. */
  @Post("rolls")
  roll(@Body() body: unknown): Promise<DiceRoll> {
    return this.dice.roll(parseOrReject(diceRollRequestSchema, body, "Invalid roll request."));
  }

  /**
   * History, from newest to oldest, page by page: `GET /dice/rolls?limit=20`, then
   * `GET /dice/rolls?limit=20&before=<nextCursor>`.
   */
  @Get("rolls")
  recent(@Query() query: unknown): Promise<DiceRollsPage> {
    return this.dice.recent(parseOrReject(diceRollsQuerySchema, query, "Invalid parameters."));
  }
}
