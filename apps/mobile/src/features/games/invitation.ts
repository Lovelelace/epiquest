import { type Campaign, formatInviteCode, normalizeInviteCode } from "@epiquest/schemas";

/**
 * The invite code in what the player typed or pasted: the code itself, its link
 * (`https://…/join/K7QM2XTA`), or a message that holds either. `null` without a code.
 */
export function inviteCodeFrom(text: string): string | null {
  const inLink = /\/join\/([A-Za-z0-9-]+)/.exec(text)?.[1];
  if (inLink) return normalizeInviteCode(inLink);
  const inMessage = /\b[A-Z0-9]{4}-[A-Z0-9]{4}\b/.exec(text)?.[0];
  return normalizeInviteCode(text) ?? normalizeInviteCode(inMessage ?? "");
}

/** Message to send to a player. `webUrl`: the website's address, when the app knows it. */
export function invitationMessage(game: Campaign, code: string, webUrl: string | undefined) {
  const invite = `Join “${game.name}” on EpiQuest with the code ${formatInviteCode(code)}.`;
  return webUrl ? `${invite}\n${webUrl.replace(/\/+$/, "")}/join/${code}` : invite;
}
