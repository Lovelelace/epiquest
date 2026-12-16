import { ConflictException, ForbiddenException, NotFoundException } from "@nestjs/common";

/**
 * Same response for a game that does not exist and for a game the user is not a member of: it
 * does not reveal which games exist.
 */
export const campaignNotFound = () =>
  new NotFoundException({ code: "CAMPAIGN_NOT_FOUND", message: "This game does not exist." });

export const gmOnly = () =>
  new ForbiddenException({ code: "GM_ONLY", message: "Only the game's GM can do this." });

export const memberNotFound = () =>
  new NotFoundException({
    code: "MEMBER_NOT_FOUND",
    message: "This player is not a member of the game.",
  });

export const gmCannotLeave = () =>
  new ConflictException({
    code: "GM_CANNOT_LEAVE",
    message: "The GM cannot leave the game: hand the GM role to a player, or delete the game.",
  });

export const maxPlayersTooLow = (playerCount: number) =>
  new ConflictException({
    code: "MAX_PLAYERS_TOO_LOW",
    message: `The game already has ${playerCount} players: remove some before lowering the limit.`,
    details: { playerCount },
  });
