import {
  TABLE_EVENTS,
  type DiceRoll,
  type DiceRollRequest,
  type TableAck,
  type TableRollVisibility,
} from "@epiquest/schemas";
import { RollRefusedError } from "@/features/dice";

/** Intitulé d'un jet lancé sans libellé : la table en exige un. */
export const DEFAULT_ROLL_LABEL = "Jet de dés";

/**
 * Fonction de lancer du `DiceRoller` pour la table : le jet part par la socket (`table:roll`),
 * le serveur le tire, le range dans l'historique de la table et le diffuse. L'accusé de
 * réception porte le jet, que le plateau montre ensuite.
 */
export function rollAtTable(
  send: (event: string, payload: unknown) => Promise<TableAck>,
  campaignId: string,
  visibility: TableRollVisibility,
): (request: DiceRollRequest) => Promise<DiceRoll> {
  return async ({ expression, label }) => {
    const ack = await send(TABLE_EVENTS.roll, {
      campaignId,
      label: label ?? DEFAULT_ROLL_LABEL,
      expression,
      visibility,
    });
    if (!ack.ok) throw new RollRefusedError(ack.error.message);
    if (ack.roll === undefined) throw new Error("Jet accepté sans résultat");
    const {
      id,
      label: rolledLabel,
      expression: canonical,
      total,
      groups,
      detail,
      rolledAt,
    } = ack.roll;
    return { id, label: rolledLabel, expression: canonical, total, groups, detail, rolledAt };
  };
}
