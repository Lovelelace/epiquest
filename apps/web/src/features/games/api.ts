import {
  campaignSchema,
  campaignSummarySchema,
  characterSchema,
  invitationPreviewSchema,
  type Campaign,
  type CampaignSummary,
  type Character,
  type CreateCampaignRequest,
  type InvitationPreview,
  type UpdateCampaignRequest,
} from "@epiquest/schemas";
import { z } from "zod";
import { apiRequest } from "@/shared/lib/http";

const id = encodeURIComponent;

/** The signed-in account's games, newest first. */
export function listGames(): Promise<CampaignSummary[]> {
  return apiRequest(campaignSummarySchema.array(), "/campaigns");
}

export function createGame(request: CreateCampaignRequest): Promise<Campaign> {
  return apiRequest(campaignSchema, "/campaigns", { method: "POST", body: request });
}

export function getGame(campaignId: string): Promise<Campaign> {
  return apiRequest(campaignSchema, `/campaigns/${id(campaignId)}`);
}

export function updateGame(campaignId: string, patch: UpdateCampaignRequest): Promise<Campaign> {
  return apiRequest(campaignSchema, `/campaigns/${id(campaignId)}`, {
    method: "PATCH",
    body: patch,
  });
}

export async function deleteGame(campaignId: string): Promise<void> {
  await apiRequest(z.null(), `/campaigns/${id(campaignId)}`, { method: "DELETE" });
}

/** Removes a player (GM), or leaves the game (with one's own identifier). */
export async function removeMember(campaignId: string, userId: string): Promise<void> {
  await apiRequest(z.null(), `/campaigns/${id(campaignId)}/members/${id(userId)}`, {
    method: "DELETE",
  });
}

/** The signed-in player's character for the game, one of theirs, or none. */
export function chooseCharacter(campaignId: string, characterId: string | null): Promise<Campaign> {
  return apiRequest(campaignSchema, `/campaigns/${id(campaignId)}/character`, {
    method: "PUT",
    body: { characterId },
  });
}

/** The sheet of a member's character, to read. */
export function getMemberCharacter(campaignId: string, userId: string): Promise<Character> {
  return apiRequest(
    characterSchema,
    `/campaigns/${id(campaignId)}/members/${id(userId)}/character`,
  );
}

export function transferGm(campaignId: string, userId: string): Promise<Campaign> {
  return apiRequest(campaignSchema, `/campaigns/${id(campaignId)}/transfer-gm`, {
    method: "POST",
    body: { userId },
  });
}

export function banMember(campaignId: string, userId: string): Promise<Campaign> {
  return apiRequest(campaignSchema, `/campaigns/${id(campaignId)}/bans`, {
    method: "POST",
    body: { userId },
  });
}

export async function unbanMember(campaignId: string, userId: string): Promise<void> {
  await apiRequest(z.null(), `/campaigns/${id(campaignId)}/bans/${id(userId)}`, {
    method: "DELETE",
  });
}

/** Draws a new invite code; also reopens closed invitations. */
export function newInviteCode(campaignId: string): Promise<Campaign> {
  return apiRequest(campaignSchema, `/campaigns/${id(campaignId)}/invite-code`, {
    method: "POST",
  });
}

export function closeInvitations(campaignId: string): Promise<Campaign> {
  return apiRequest(campaignSchema, `/campaigns/${id(campaignId)}/invite-code`, {
    method: "DELETE",
  });
}

/** What an invitation shows, also without a session. */
export function previewInvitation(code: string): Promise<InvitationPreview> {
  return apiRequest(invitationPreviewSchema, `/invitations/${id(code)}`);
}

export function joinGame(code: string): Promise<Campaign> {
  return apiRequest(campaignSchema, `/invitations/${id(code)}/join`, { method: "POST" });
}
