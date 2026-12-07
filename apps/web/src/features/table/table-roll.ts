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
  send: Send,
  campaignId: string,
  visibility: TableRollVisibility,
): (request: DiceRollRequest) => Promise<DiceRoll> {
  return async ({ expression, label }) =>
    rolledFrom(
      await send(TABLE_EVENTS.roll, {
        campaignId,
        label: label ?? DEFAULT_ROLL_LABEL,
        expression,
        visibility,
      }),
    );
}

/**
 * Fonction de lancer du `DiceRoller` pour un joueur (`table:player-roll`) : toujours public, le
 * serveur le diffuse au MJ et aux joueurs avec le nom de celui qui a lancé.
 */
export function rollAsPlayer(
  send: Send,
  campaignId: string,
): (request: DiceRollRequest) => Promise<DiceRoll> {
  return async ({ expression, label }) =>
    rolledFrom(
      await send(TABLE_EVENTS.playerRoll, {
        campaignId,
        label: label ?? DEFAULT_ROLL_LABEL,
        expression,
      }),
    );
}

type Send = (event: string, payload: unknown) => Promise<TableAck>;

/** Le jet tiré par le serveur, au format du lanceur ; un refus devient une `RollRefusedError`. */
function rolledFrom(ack: TableAck): DiceRoll {
  if (!ack.ok) throw new RollRefusedError(ack.error.message);
  if (ack.roll === undefined) throw new Error("Jet accepté sans résultat");
  const { id, label, expression, total, groups, detail, rolledAt } = ack.roll;
  return { id, label, expression, total, groups, detail, rolledAt };
}
