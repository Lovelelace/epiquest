import type { TableAck, TableErrorCode } from "@epiquest/schemas";

/** Messages a non-developer can understand (CODE-17), one per stable code. */
const MESSAGES: Record<TableErrorCode, string> = {
  INVALID_MESSAGE: "The request is malformed.",
  UNAUTHENTICATED: "You must be signed in to join a table.",
  NOT_A_MEMBER: "You are not a member of this campaign.",
  FORBIDDEN: "Only the GM can do this.",
  NOT_JOINED: "Join this campaign's table first.",
  TOKEN_NOT_FOUND: "This token does not exist on the table.",
  OUT_OF_MAP: "This cell is outside the map.",
  BLOCKED_BY_WALL: "A wall blocks this move.",
  WALL_ON_MAP_EDGE: "A wall must separate two cells of the map: its edge is already closed.",
  NO_HIT_POINTS: "This token has no hit points.",
  HIT_POINTS_ABOVE_MAXIMUM: "Hit points cannot exceed the token's maximum.",
  INVALID_DICE_NOTATION: "This dice expression is not valid.",
  NOT_YOUR_TOKEN: "You can only move your own tokens.",
  PLAYERS_CANNOT_MOVE: "In this game, only the GM moves the tokens.",
  NOT_ENOUGH_MOVEMENT: "This token cannot go that far this round.",
  OWNER_NOT_A_PLAYER: "A token can only be given to a player of this game.",
  TOO_MANY_TOKENS: "This table has too many tokens already.",
};

/** Error in the uniform format; `message` refines the code's default message. */
export function tableError(code: TableErrorCode, message?: string): TableAck {
  return { ok: false, error: { code, message: message ?? MESSAGES[code] } };
}

export const TABLE_OK: TableAck = { ok: true };
