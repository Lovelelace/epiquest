import { diceRollSchema, type DiceRoll, type DiceRollRequest } from "@epiquest/schemas";
import { apiRequest } from "@/shared/lib/http";

/** Lance un jet sur le serveur, qui tire les dés et l'enregistre. */
export function postDiceRoll(request: DiceRollRequest): Promise<DiceRoll> {
  return apiRequest(diceRollSchema, "/dice/rolls", { method: "POST", body: request });
}
