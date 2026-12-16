import { schema, type SrdDatabase } from "@epiquest/db";
import {
  normalizeInviteCode,
  type Campaign,
  type InvitationPreview,
  type InvitationStatus,
} from "@epiquest/schemas";
import { Inject, Injectable } from "@nestjs/common";
import { and, count, eq } from "drizzle-orm";
import { rejectIfLimited } from "../../shared/rate-limit/too-many-attempts.js";
import { CAMPAIGN_LIMITERS, type CampaignLimiters } from "./campaign-limits.js";
import { bannedFromCampaign, campaignFull, inviteNotFound } from "./campaign-errors.js";
import { CampaignEvents } from "./campaign-events.js";
import { CAMPAIGNS_DATABASE } from "./campaigns-database.js";
import { CampaignsService } from "./campaigns.service.js";

const { campaignBans, campaignMembers, campaigns, users } = schema;

type CampaignRow = typeof campaigns.$inferSelect;
type Transaction = Parameters<Parameters<SrdDatabase["transaction"]>[0]>[0];

/** Who opens the invitation: their IP address, and their account if they are signed in. */
export interface Visitor {
  ip: string;
  userId: string | null;
}

/**
 * Invitations: what a code shows before joining, and joining. Wrong codes are limited per IP
 * address and per account; valid ones never are.
 */
@Injectable()
export class InvitationsService {
  constructor(
    @Inject(CAMPAIGNS_DATABASE) private readonly db: SrdDatabase,
    @Inject(CAMPAIGN_LIMITERS) private readonly limiters: CampaignLimiters,
    private readonly campaigns: CampaignsService,
    private readonly events: CampaignEvents,
  ) {}

  /** The game behind a code, and where the visitor stands. A visitor without a session may look. */
  async preview(rawCode: string, visitor: Visitor): Promise<InvitationPreview> {
    const campaign = await this.findByCode(this.db, rawCode, visitor);
    const gm = await this.db
      .select({ name: users.displayName })
      .from(campaignMembers)
      .innerJoin(users, eq(users.id, campaignMembers.userId))
      .where(and(eq(campaignMembers.campaignId, campaign.id), eq(campaignMembers.role, "gm")))
      .limit(1);
    const playerCount = await this.playerCount(this.db, campaign.id);
    const status = await this.statusOf(this.db, campaign, playerCount, visitor.userId);
    return {
      name: campaign.name,
      gmName: gm[0]?.name ?? "",
      playerCount,
      maxPlayers: campaign.maxPlayers,
      status,
      campaignId: status === "member" ? campaign.id : null,
    };
  }

  /**
   * Joins the game as a player. A member already in it gets the game back, without error. The
   * game's row stays locked until the end, so that two players cannot take the last seat.
   */
  async join(rawCode: string, visitor: Visitor & { userId: string }): Promise<Campaign> {
    const { campaignId, joined } = await this.db.transaction(async (tx) => {
      const campaign = await this.findByCode(tx, rawCode, visitor, true);
      const playerCount = await this.playerCount(tx, campaign.id);
      const status = await this.statusOf(tx, campaign, playerCount, visitor.userId);
      if (status === "banned") throw bannedFromCampaign();
      if (status === "full") throw campaignFull();
      if (status !== "open") return { campaignId: campaign.id, joined: false };
      await tx
        .insert(campaignMembers)
        .values({ campaignId: campaign.id, userId: visitor.userId, role: "player" });
      return { campaignId: campaign.id, joined: true };
    });
    if (joined) this.events.changed(campaignId);
    return this.campaigns.get(visitor.userId, campaignId);
  }

  /** The game whose code this is; a wrong code counts against the visitor's limits. */
  private async findByCode(
    db: SrdDatabase | Transaction,
    rawCode: string,
    { ip, userId }: Visitor,
    lock = false,
  ): Promise<CampaignRow> {
    rejectIfLimited(
      this.limiters.wrongCodePerIp.peek(ip),
      ...(userId === null ? [] : [this.limiters.wrongCodePerUser.peek(userId)]),
    );
    const code = normalizeInviteCode(rawCode);
    let campaign: CampaignRow | undefined;
    if (code !== null) {
      const query = db.select().from(campaigns).where(eq(campaigns.inviteCode, code)).limit(1);
      [campaign] = lock ? await query.for("update") : await query;
    }
    if (campaign === undefined) {
      this.limiters.wrongCodePerIp.hit(ip);
      if (userId !== null) this.limiters.wrongCodePerUser.hit(userId);
      throw inviteNotFound();
    }
    return campaign;
  }

  private async playerCount(db: SrdDatabase | Transaction, campaignId: string): Promise<number> {
    const [row] = await db
      .select({ count: count() })
      .from(campaignMembers)
      .where(and(eq(campaignMembers.campaignId, campaignId), eq(campaignMembers.role, "player")));
    return row?.count ?? 0;
  }

  /** Member first, then blocked, then full: a member of a full game still reaches the lobby. */
  private async statusOf(
    db: SrdDatabase | Transaction,
    campaign: CampaignRow,
    playerCount: number,
    userId: string | null,
  ): Promise<InvitationStatus> {
    if (userId !== null) {
      const [member] = await db
        .select({ userId: campaignMembers.userId })
        .from(campaignMembers)
        .where(and(eq(campaignMembers.campaignId, campaign.id), eq(campaignMembers.userId, userId)))
        .limit(1);
      if (member) return "member";
      const [ban] = await db
        .select({ userId: campaignBans.userId })
        .from(campaignBans)
        .where(and(eq(campaignBans.campaignId, campaign.id), eq(campaignBans.userId, userId)))
        .limit(1);
      if (ban) return "banned";
    }
    return playerCount >= campaign.maxPlayers ? "full" : "open";
  }
}
