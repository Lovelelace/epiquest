import {
  TABLE_EVENTS,
  type DiceRoll,
  type DiceRollRequest,
  type TableAck,
  type TableRollVisibility,
} from "@epiquest/schemas";
import { RollRefusedError } from "@/features/dice";

/** Title of a roll made without a label: the table requires one. */
export const DEFAULT_ROLL_LABEL = "Dice roll";

/**
 * `DiceRoller` roll function for the table: the roll goes through the socket (`table:roll`),
 * the server rolls it, stores it in the table's history and broadcasts it. The acknowledgement
 * carries the roll, which the tray then shows.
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
 * `DiceRoller` roll function for a player (`table:player-roll`): always public, the server
 * broadcasts it to the GM and the players with the name of whoever rolled.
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

/** The roll made by the server, in the roller's format; a refusal becomes a `RollRefusedError`. */
function rolledFrom(ack: TableAck): DiceRoll {
  if (!ack.ok) throw new RollRefusedError(ack.error.message);
  if (ack.roll === undefined) throw new Error("Roll accepted without a result");
  const { id, label, expression, total, groups, detail, rolledAt } = ack.roll;
  return { id, label, expression, total, groups, detail, rolledAt };
}
