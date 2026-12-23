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

export const gmHasNoCharacter = () =>
  new ConflictException({
    code: "GM_HAS_NO_CHARACTER",
    message: "The GM runs the game: only players bring a character.",
  });

export const characterInAnotherGame = () =>
  new ConflictException({
    code: "CHARACTER_IN_ANOTHER_GAME",
    message: "This character is already in another game: take it out of that game first.",
  });

export const noCharacterChosen = () =>
  new NotFoundException({
    code: "NO_CHARACTER_CHOSEN",
    message: "This player has not chosen a character for the game.",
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

/** Same response for a code that never existed, was regenerated, or whose invitations are closed. */
export const inviteNotFound = () =>
  new NotFoundException({
    code: "INVITE_NOT_FOUND",
    message: "This invitation does not exist or is no longer valid.",
  });

export const bannedFromCampaign = () =>
  new ForbiddenException({
    code: "BANNED_FROM_CAMPAIGN",
    message: "The GM removed you from this game: you cannot join it again.",
  });

export const campaignFull = () =>
  new ConflictException({ code: "CAMPAIGN_FULL", message: "This game is full." });

export const banNotFound = () =>
  new NotFoundException({ code: "BAN_NOT_FOUND", message: "This player is not blocked." });
