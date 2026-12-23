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
  DOOR_NOT_FOUND: "There is no door on this edge.",
  MAP_NOT_FOUND: "This map does not exist in the campaign.",
  NO_HIT_POINTS: "This token has no hit points.",
  HIT_POINTS_ABOVE_MAXIMUM: "Hit points cannot exceed the token's maximum.",
  INVALID_DICE_NOTATION: "This dice expression is not valid.",
  NO_COMBAT: "No combat is running on this table.",
  NOT_A_COMBATANT: "This token is not in the combat.",
  MISSING_INITIATIVE: "Every combatant needs an initiative before the combat starts.",
  COMBAT_NOT_STARTED: "Start the combat first.",
  TOO_MANY_TOKENS: "This table already has as many tokens as it can hold.",
  TOO_MANY_SNAPSHOTS: "This campaign already has 20 save points. Delete one first.",
  SNAPSHOT_NOT_FOUND: "This save point no longer exists.",
  STORAGE_UNAVAILABLE: "Save points cannot be reached right now. Try again in a moment.",
  TOO_MANY_HANDOUTS: "The journal is full. Delete an entry first.",
  HANDOUT_NOT_FOUND: "This journal entry no longer exists.",
  TOO_FAST: "Wait a moment before pointing again.",
  TOO_MANY_TEMPLATES: "This map already shows as many areas as it can. Erase one first.",
  TEMPLATE_NOT_FOUND: "This area is no longer on the map.",
  CHARACTER_NOT_FOUND: "This character is not in the game: its player chooses it in the lobby.",
  NO_SUCH_ATTACK: "This token has no such attack.",
  NOT_YOUR_TOKEN: "You can only move the tokens the GM gave you.",
  PLAYERS_CANNOT_MOVE: "In this game, only the GM moves the tokens.",
  NOT_YOUR_TURN: "Wait for this token's turn to move it.",
  NOT_ENOUGH_MOVEMENT: "This token does not have enough movement left to go there.",
  OWNER_NOT_A_PLAYER: "A token can only be given to a player of this game.",
  TOKEN_CANNOT_MOVE:
    "This token cannot move: it is grappled, restrained, paralyzed, petrified, stunned, unconscious or at 0 HP.",
  CELL_IN_FOG: "Your token can only walk on revealed cells.",
};

/** Error in the uniform format; `message` refines the code's default message. */
export function tableError(code: TableErrorCode, message?: string): TableAck {
  return { ok: false, error: { code, message: message ?? MESSAGES[code] } };
}

export const TABLE_OK: TableAck = { ok: true };
