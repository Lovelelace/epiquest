import type { CampaignId } from "@epiquest/schemas";

/** A user's role in a campaign. */
export type CampaignRole = "gm" | "player";

/**
 * Who belongs to a campaign, asked by the table (ARCH-14): it never reads the games feature's
 * tables. `roleOf` and `nameOf` answer at once, so that every table action stays synchronous;
 * `load` reads a campaign's members first, when a connection joins its table and whenever its
 * members change.
 */
export interface CampaignMembership {
  /** Reads (again) the campaign's members. */
  load(campaignId: CampaignId): Promise<void>;
  /** The user's role in the campaign, or `null` if they are not a member. */
  roleOf(userId: string, campaignId: CampaignId): CampaignRole | null;
  /** The user's display name in the campaign (roll log), or `null`. */
  nameOf(userId: string, campaignId: CampaignId): string | null;
  /** Whether the game lets players move the tokens the GM gives them (a lobby setting). */
  playersMoveTokens(campaignId: CampaignId): boolean;
  /**
   * The characters the players bring to the game, or `null` when the table does not track them
   * (the demo): a character token whose character left the game goes back to nobody.
   */
  charactersInGame(campaignId: CampaignId): ReadonlySet<string> | null;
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

  load(): Promise<void> {
    return Promise.resolve();
  }

  roleOf(userId: string, campaignId: CampaignId): CampaignRole | null {
    return this.members.get(membershipKey(userId, campaignId))?.role ?? null;
  }

  nameOf(userId: string, campaignId: CampaignId): string | null {
    return this.members.get(membershipKey(userId, campaignId))?.name ?? null;
  }

  /** The demo lets its players move Lyra and Brann. */
  playersMoveTokens(campaignId: CampaignId): boolean {
    return campaignId === DEMO_CAMPAIGN_ID;
  }

  /** The demo's characters are not stored: its tokens keep their owners. */
  charactersInGame(): ReadonlySet<string> | null {
    return null;
  }
}

function membershipKey(userId: string, campaignId: CampaignId): string {
  return `${campaignId}/${userId}`;
}

/** How the games feature answers (its exported `CampaignsService`, ARCH-14). */
export interface CampaignMembersSource {
  tableMembersOf(
    campaignId: string,
  ): Promise<
    { userId: string; role: CampaignRole; displayName: string; characterId: string | null }[]
  >;
  tableSettingsOf(campaignId: string): Promise<{ playersMoveTokens: boolean } | null>;
}

/**
 * The table's directory: the demo campaign from memory, every other campaign from the games
 * feature, kept per campaign until it is loaded again.
 */
export class CampaignDirectory implements CampaignMembership {
  private readonly campaigns = new Map<
    CampaignId,
    Map<string, { role: CampaignRole; name: string }>
  >();
  private readonly settings = new Map<CampaignId, { playersMoveTokens: boolean }>();
  private readonly characters = new Map<CampaignId, ReadonlySet<string>>();
  /** Number of the last read started, and of the last read kept, for each campaign. */
  private readSequence = 0;
  private readonly keptRead = new Map<CampaignId, number>();

  constructor(
    private readonly games: CampaignMembersSource,
    private readonly demo: CampaignMembership = new DemoCampaignMembership(),
  ) {}

  async load(campaignId: CampaignId): Promise<void> {
    if (campaignId === DEMO_CAMPAIGN_ID) return;
    const read = ++this.readSequence;
    const [members, settings] = await Promise.all([
      this.games.tableMembersOf(campaignId),
      this.games.tableSettingsOf(campaignId),
    ]);
    // A slower read started earlier must never put back a member removed since.
    if (read < (this.keptRead.get(campaignId) ?? 0)) return;
    this.keptRead.set(campaignId, read);
    this.campaigns.set(
      campaignId,
      new Map(members.map((m) => [m.userId, { role: m.role, name: m.displayName }])),
    );
    this.settings.set(campaignId, { playersMoveTokens: settings?.playersMoveTokens ?? false });
    this.characters.set(
      campaignId,
      new Set(members.flatMap((m) => (m.characterId === null ? [] : [m.characterId]))),
    );
  }

  roleOf(userId: string, campaignId: CampaignId): CampaignRole | null {
    if (campaignId === DEMO_CAMPAIGN_ID) return this.demo.roleOf(userId, campaignId);
    return this.campaigns.get(campaignId)?.get(userId)?.role ?? null;
  }

  nameOf(userId: string, campaignId: CampaignId): string | null {
    if (campaignId === DEMO_CAMPAIGN_ID) return this.demo.nameOf(userId, campaignId);
    return this.campaigns.get(campaignId)?.get(userId)?.name ?? null;
  }

  playersMoveTokens(campaignId: CampaignId): boolean {
    if (campaignId === DEMO_CAMPAIGN_ID) return this.demo.playersMoveTokens(campaignId);
    return this.settings.get(campaignId)?.playersMoveTokens ?? false;
  }

  charactersInGame(campaignId: CampaignId): ReadonlySet<string> | null {
    if (campaignId === DEMO_CAMPAIGN_ID) return this.demo.charactersInGame(campaignId);
    return this.characters.get(campaignId) ?? new Set();
  }
}
