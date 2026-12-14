import type { CampaignId } from "@epiquest/schemas";

/** A user's role in a campaign. */
export type CampaignRole = "gm" | "player";

/**
 * Interface provided by the accounts and campaigns feature (ARCH-14, ARCH-16).
 * The table never reads that feature's tables: it only asks it for a role.
 */
export interface CampaignMembership {
  /** The user's role in the campaign, or `null` if they are not a member. */
  roleOf(userId: string, campaignId: CampaignId): CampaignRole | null;
  /** The user's display name in the campaign (roll log), or `null`. */
  nameOf(userId: string, campaignId: CampaignId): string | null;
}

export const CAMPAIGN_MEMBERSHIP = Symbol("CAMPAIGN_MEMBERSHIP");

/** Demo campaign loaded until campaigns exist. */
export const DEMO_CAMPAIGN_ID = "5e0c4a3b-2d1f-4e6a-9b8c-7d6e5f4a3b2c";

/** Demo users: one GM and two players. */
export const DEMO_USERS = {
  gameMaster: "demo-gm",
  firstPlayer: "demo-player-1",
  secondPlayer: "demo-player-2",
} as const;

/**
 * In-memory demo directory.
 * TODO(#50): replace with the accounts and campaigns feature's service once it exists.
 */
export class DemoCampaignMembership implements CampaignMembership {
  private readonly members = new Map<string, { role: CampaignRole; name: string }>([
    [membershipKey(DEMO_USERS.gameMaster, DEMO_CAMPAIGN_ID), { role: "gm", name: "GM" }],
    [membershipKey(DEMO_USERS.firstPlayer, DEMO_CAMPAIGN_ID), { role: "player", name: "Player 1" }],
    [
      membershipKey(DEMO_USERS.secondPlayer, DEMO_CAMPAIGN_ID),
      { role: "player", name: "Player 2" },
    ],
  ]);

  roleOf(userId: string, campaignId: CampaignId): CampaignRole | null {
    return this.members.get(membershipKey(userId, campaignId))?.role ?? null;
  }

  nameOf(userId: string, campaignId: CampaignId): string | null {
    return this.members.get(membershipKey(userId, campaignId))?.name ?? null;
  }
}

function membershipKey(userId: string, campaignId: CampaignId): string {
  return `${campaignId}/${userId}`;
}
