import {
  diceRollSchema,
  diceRollsPageSchema,
  type DiceRoll,
  type DiceRollRequest,
  type DiceRollsPage,
} from "@epiquest/schemas";
import { apiRequest } from "@/shared/lib/http";

/** Lance un jet sur le serveur, qui tire les dés et l'enregistre. */
export function postDiceRoll(request: DiceRollRequest): Promise<DiceRoll> {
  return apiRequest(diceRollSchema, "/dice/rolls", { method: "POST", body: request });
}

/** Demande d'une page de l'historique : `before` est le `nextCursor` de la page précédente. */
export interface DiceHistoryQuery {
  limit?: number;
  before?: string;
}

/** Une page de l'historique des jets, du plus récent au plus ancien. */
export function getDiceRolls({ limit, before }: DiceHistoryQuery = {}): Promise<DiceRollsPage> {
  const params = new URLSearchParams();
  if (limit !== undefined) params.set("limit", String(limit));
  if (before !== undefined) params.set("before", before);
  const query = params.toString();
  return apiRequest(diceRollsPageSchema, query === "" ? "/dice/rolls" : `/dice/rolls?${query}`);
}

/**
 * Jet refusé pour une raison à montrer telle quelle (expression invalide, droits…). Une autre vue
 * que `/des` peut la lever depuis sa propre fonction de lancer.
 */
export class RollRefusedError extends Error {
  override readonly name = "RollRefusedError";
}
