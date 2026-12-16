import type { CampaignId } from "@epiquest/schemas";

/** A user's role in a campaign. */
export type CampaignRole = "gm" | "player";

/** A member of a campaign as the table needs them: role, and name for the roll log. */
export interface TableMember {
  role: CampaignRole;
  name: string;
}

/**
 * Who belongs to a campaign, asked by the table (ARCH-14). The table never reads the games
 * feature's tables: it asks this interface, answered by `CampaignDirectory`.
 */
export interface CampaignMembership {
  /** The user's role and name in the campaign, or `null` if they are not a member. */
  memberOf(userId: string, campaignId: CampaignId): Promise<TableMember | null>;
  /** Whether the game lets players move their own tokens (a lobby setting). */
  playersMoveTokens(campaignId: CampaignId): Promise<boolean>;
}

export const CAMPAIGN_MEMBERSHIP = Symbol("CAMPAIGN_MEMBERSHIP");

/** The demo campaign: open without an account, with demo users chosen in the address. */
export const DEMO_CAMPAIGN_ID = "5e0c4a3b-2d1f-4e6a-9b8c-7d6e5f4a3b2c";

/** Demo users: one GM and two players. */
export const DEMO_USERS = {
  gameMaster: "demo-gm",
  firstPlayer: "demo-player-1",
  secondPlayer: "demo-player-2",
} as const;

const DEMO_USER_IDS: ReadonlySet<string> = new Set(Object.values(DEMO_USERS));

/** Whether an identifier sent by the client is one of the demo users (valid in the demo only). */
export const isDemoUser = (userId: string) => DEMO_USER_IDS.has(userId);

/** The demo campaign's members, in memory. */
export class DemoCampaignMembership implements CampaignMembership {
  private readonly members = new Map<string, { role: CampaignRole; name: string }>([
    [membershipKey(DEMO_USERS.gameMaster, DEMO_CAMPAIGN_ID), { role: "gm", name: "GM" }],
    [membershipKey(DEMO_USERS.firstPlayer, DEMO_CAMPAIGN_ID), { role: "player", name: "Player 1" }],
    [
      membershipKey(DEMO_USERS.secondPlayer, DEMO_CAMPAIGN_ID),
      { role: "player", name: "Player 2" },
    ],
  ]);

  memberOf(userId: string, campaignId: CampaignId): Promise<TableMember | null> {
    return Promise.resolve(this.members.get(membershipKey(userId, campaignId)) ?? null);
  }

  /** The demo lets its players move Lyra and Brann. */
  playersMoveTokens(campaignId: CampaignId): Promise<boolean> {
    return Promise.resolve(campaignId === DEMO_CAMPAIGN_ID);
  }
}

function membershipKey(userId: string, campaignId: CampaignId): string {
  return `${campaignId}/${userId}`;
}

/** How the games feature answers (its exported `CampaignsService`, ARCH-14). */
export interface CampaignMembersSource {
  memberOf(
    userId: string,
    campaignId: string,
  ): Promise<{ role: CampaignRole; displayName: string } | null>;
  tableSettingsOf(campaignId: string): Promise<{ playersMoveTokens: boolean } | null>;
}

/**
 * The table's directory: the demo campaign from memory, every other campaign from the games
 * feature, with the members' display names.
 */
export class CampaignDirectory implements CampaignMembership {
  constructor(
    private readonly games: CampaignMembersSource,
    private readonly demo: CampaignMembership = new DemoCampaignMembership(),
  ) {}

  async memberOf(userId: string, campaignId: CampaignId): Promise<TableMember | null> {
    if (campaignId === DEMO_CAMPAIGN_ID) return this.demo.memberOf(userId, campaignId);
    const member = await this.games.memberOf(userId, campaignId);
    return member ? { role: member.role, name: member.displayName } : null;
  }

  async playersMoveTokens(campaignId: CampaignId): Promise<boolean> {
    if (campaignId === DEMO_CAMPAIGN_ID) return this.demo.playersMoveTokens(campaignId);
    return (await this.games.tableSettingsOf(campaignId))?.playersMoveTokens ?? false;
  }
}
