import {
  diceRollSchema,
  diceRollsPageSchema,
  type DiceRoll,
  type DiceRollRequest,
  type DiceRollsPage,
} from "@epiquest/schemas";
import { apiRequest } from "@/shared/lib/http";

/** Sends a roll to the server, which rolls the dice and records it. */
export function postDiceRoll(request: DiceRollRequest): Promise<DiceRoll> {
  return apiRequest(diceRollSchema, "/dice/rolls", { method: "POST", body: request });
}

/** Request for a page of history: `before` is the previous page's `nextCursor`. */
export interface DiceHistoryQuery {
  limit?: number;
  before?: string;
}

/** One page of the roll history, newest first. */
export function getDiceRolls({ limit, before }: DiceHistoryQuery = {}): Promise<DiceRollsPage> {
  const params = new URLSearchParams();
  if (limit !== undefined) params.set("limit", String(limit));
  if (before !== undefined) params.set("before", before);
  const query = params.toString();
  return apiRequest(diceRollsPageSchema, query === "" ? "/dice/rolls" : `/dice/rolls?${query}`);
}

/**
 * Roll refused for a reason to show as is (invalid expression, permissions…). A view other than
 * `/dice` can throw it from its own roll function.
 */
export class RollRefusedError extends Error {
  override readonly name = "RollRefusedError";
}
