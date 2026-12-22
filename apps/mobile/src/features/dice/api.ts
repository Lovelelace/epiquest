import {
  diceRollSchema,
  diceRollsPageSchema,
  type DiceRoll,
  type DiceRollRequest,
  type DiceRollsPage,
} from "@epiquest/schemas";
import { apiRequest } from "../../shared/api";

/** Sends a roll to the server, which rolls the dice and records it (SEC-02). */
export function postDiceRoll(request: DiceRollRequest): Promise<DiceRoll> {
  return apiRequest(diceRollSchema, "/dice/rolls", { method: "POST", body: request });
}

const PAGE_SIZE = 20;

/** One page of the roll history, newest first. `before` is the previous page's `nextCursor`. */
export function getDiceRolls(before?: string): Promise<DiceRollsPage> {
  const after = before === undefined ? "" : `&before=${before}`;
  return apiRequest(diceRollsPageSchema, `/dice/rolls?limit=${PAGE_SIZE}${after}`);
}
