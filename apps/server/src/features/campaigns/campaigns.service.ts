import { schema, type SrdDatabase } from "@epiquest/db";
import {
  campaignRoleSchema,
  type Campaign,
  type CampaignBan,
  type CampaignMember,
  type CampaignRole,
  type CampaignSummary,
  type Character,
  type CreateCampaignRequest,
  type UpdateCampaignRequest,
} from "@epiquest/schemas";
import { Inject, Injectable } from "@nestjs/common";
import { and, asc, count, desc, eq, inArray } from "drizzle-orm";
import { CharactersService } from "../characters/characters.service.js";
import { CampaignEvents } from "./campaign-events.js";
import { CAMPAIGNS_DATABASE } from "./campaigns-database.js";
import {
  banNotFound,
  campaignNotFound,
  characterInAnotherGame,
  gmCannotLeave,
  gmHasNoCharacter,
  gmOnly,
  maxPlayersTooLow,
  memberNotFound,
  noCharacterChosen,
} from "./campaign-errors.js";
import { newInviteCode } from "./invite-code.js";

const { campaignBans, campaignMembers, campaigns, users } = schema;

type CampaignRow = typeof campaigns.$inferSelect;

/** PostgreSQL code for a violated unique constraint (an invite code drawn twice). */
const UNIQUE_VIOLATION = "23505";
const MAX_CODE_ATTEMPTS = 5;

function isUniqueViolation(error: unknown): boolean {
  const cause = error instanceof Error && "cause" in error ? error.cause : error;
  return typeof cause === "object" && cause !== null && "code" in cause
    ? cause.code === UNIQUE_VIOLATION
    : false;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Roles read back from the database are checked against the contract (DATA-05). */
const toRole = (role: string): CampaignRole => campaignRoleSchema.parse(role);

/**
 * Games and their members. Every method takes the user making the request: the service checks
 * their membership and role itself, whatever the client claims (SEC-07).
 */
@Injectable()
export class CampaignsService {
  constructor(
    @Inject(CAMPAIGNS_DATABASE) private readonly db: SrdDatabase,
    private readonly events: CampaignEvents,
    private readonly characters: CharactersService,
  ) {}

  /** Creates a game; whoever creates it becomes its GM. */
  async create(userId: string, request: CreateCampaignRequest): Promise<Campaign> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        const id = await this.db.transaction(async (tx) => {
          const [created] = await tx
            .insert(campaigns)
            .values({ ...request, inviteCode: newInviteCode() })
            .returning({ id: campaigns.id });
          if (!created) throw new Error("Game inserted but no row returned");
          await tx.insert(campaignMembers).values({ campaignId: created.id, userId, role: "gm" });
          return created.id;
        });
        return this.get(userId, id);
      } catch (error) {
        // An invite code already taken: draw another one.
        if (!isUniqueViolation(error) || attempt >= MAX_CODE_ATTEMPTS) throw error;
      }
    }
  }

  /** The user's games, most recently created first. */
  async list(userId: string): Promise<CampaignSummary[]> {
    const mine = await this.db
      .select({ campaign: campaigns, role: campaignMembers.role })
      .from(campaignMembers)
      .innerJoin(campaigns, eq(campaigns.id, campaignMembers.campaignId))
      .where(eq(campaignMembers.userId, userId))
      .orderBy(desc(campaigns.createdAt), desc(campaigns.id));
    if (mine.length === 0) return [];
    const ids = mine.map(({ campaign }) => campaign.id);
    const gms = await this.db
      .select({ campaignId: campaignMembers.campaignId, name: users.displayName })
      .from(campaignMembers)
      .innerJoin(users, eq(users.id, campaignMembers.userId))
      .where(and(inArray(campaignMembers.campaignId, ids), eq(campaignMembers.role, "gm")));
    const players = await this.db
      .select({ campaignId: campaignMembers.campaignId, count: count() })
      .from(campaignMembers)
      .where(and(inArray(campaignMembers.campaignId, ids), eq(campaignMembers.role, "player")))
      .groupBy(campaignMembers.campaignId);
    return mine.map(({ campaign, role }) => ({
      id: campaign.id,
      name: campaign.name,
      description: campaign.description,
      myRole: toRole(role),
      gmName: gms.find((gm) => gm.campaignId === campaign.id)?.name ?? "",
      playerCount: players.find((entry) => entry.campaignId === campaign.id)?.count ?? 0,
      maxPlayers: campaign.maxPlayers,
    }));
  }

  /** A game as its member sees it; `404` for a non-member. */
  async get(userId: string, campaignId: string): Promise<Campaign> {
    const { campaign, role } = await this.membership(userId, campaignId);
    const bans = role === "gm" ? await this.bans(campaignId) : null;
    return this.toCampaign(campaign, role, await this.members(campaignId), bans);
  }

  /** Changes the settings (GM only). The player limit cannot go below the current players. */
  async update(
    userId: string,
    campaignId: string,
    patch: UpdateCampaignRequest,
  ): Promise<Campaign> {
    await this.requireGm(userId, campaignId);
    await this.db.transaction(async (tx) => {
      // The game's row stays locked, as in a join, so a player cannot join past the new limit.
      await tx
        .select({ id: campaigns.id })
        .from(campaigns)
        .where(eq(campaigns.id, campaignId))
        .for("update");
      if (patch.maxPlayers !== undefined) {
        const [row] = await tx
          .select({ count: count() })
          .from(campaignMembers)
          .where(
            and(eq(campaignMembers.campaignId, campaignId), eq(campaignMembers.role, "player")),
          );
        const playerCount = row?.count ?? 0;
        if (patch.maxPlayers < playerCount) throw maxPlayersTooLow(playerCount);
      }
      await tx
        .update(campaigns)
        .set({ ...patch, updatedAt: new Date() })
        .where(eq(campaigns.id, campaignId));
    });
    this.events.changed(campaignId);
    return this.get(userId, campaignId);
  }

  /** Deletes the game and its memberships (GM only); the table feature deletes its table. */
  async delete(userId: string, campaignId: string): Promise<void> {
    await this.requireGm(userId, campaignId);
    await this.db.delete(campaigns).where(eq(campaigns.id, campaignId));
    this.events.changed(campaignId);
    this.events.deleted(campaignId);
  }

  /**
   * Removes a member. A player may remove themselves (leave the game); only the GM may remove
   * someone else. The GM cannot leave: they hand the role over first, or delete the game.
   */
  async removeMember(userId: string, campaignId: string, memberId: string): Promise<void> {
    const { role } = await this.membership(userId, campaignId);
    if (memberId === userId) {
      if (role === "gm") throw gmCannotLeave();
    } else {
      if (role !== "gm") throw gmOnly();
      const target = await this.findMember(campaignId, memberId);
      if (!target) throw memberNotFound();
    }
    await this.db
      .delete(campaignMembers)
      .where(and(eq(campaignMembers.campaignId, campaignId), eq(campaignMembers.userId, memberId)));
    this.events.changed(campaignId);
  }

  /** Hands the GM role to a player (GM only); the former GM becomes a player. */
  async transferGm(userId: string, campaignId: string, newGmId: string): Promise<Campaign> {
    await this.requireGm(userId, campaignId);
    const target = await this.findMember(campaignId, newGmId);
    if (!target || target.role !== "player") throw memberNotFound();
    await this.db.transaction(async (tx) => {
      // In this order: the unique index allows only one GM at a time. Each update must change
      // exactly one row, or the transaction rolls back: a target who left in the meantime, or a
      // second transfer at the same time, must never leave the game without a GM.
      const demoted = await tx
        .update(campaignMembers)
        .set({ role: "player" })
        .where(
          and(
            eq(campaignMembers.campaignId, campaignId),
            eq(campaignMembers.userId, userId),
            eq(campaignMembers.role, "gm"),
          ),
        )
        .returning({ userId: campaignMembers.userId });
      if (demoted.length === 0) throw gmOnly();
      const promoted = await tx
        .update(campaignMembers)
        // The GM runs the game: the character they played leaves it.
        .set({ role: "gm", characterId: null })
        .where(
          and(
            eq(campaignMembers.campaignId, campaignId),
            eq(campaignMembers.userId, newGmId),
            eq(campaignMembers.role, "player"),
          ),
        )
        .returning({ userId: campaignMembers.userId });
      if (promoted.length === 0) throw memberNotFound();
    });
    this.events.changed(campaignId);
    return this.get(userId, campaignId);
  }

  /**
   * A player chooses the character they bring to the game, or none (`null`): one of their own,
   * not already in another game.
   */
  async chooseCharacter(
    userId: string,
    campaignId: string,
    characterId: string | null,
  ): Promise<Campaign> {
    const { role } = await this.membership(userId, campaignId);
    if (role !== "player") throw gmHasNoCharacter();
    if (characterId !== null) await this.characters.requireOwner(characterId, userId);
    try {
      await this.db
        .update(campaignMembers)
        .set({ characterId })
        .where(
          and(
            eq(campaignMembers.campaignId, campaignId),
            eq(campaignMembers.userId, userId),
            eq(campaignMembers.role, "player"),
          ),
        );
    } catch (error) {
      if (isUniqueViolation(error)) throw characterInAnotherGame();
      throw error;
    }
    this.events.changed(campaignId);
    return this.get(userId, campaignId);
  }

  /**
   * The sheet of the character a member brings to the game, for any member of the game, to read.
   * The player's own notes stay theirs: they come back empty for the others.
   */
  async memberCharacter(userId: string, campaignId: string, memberId: string): Promise<Character> {
    await this.membership(userId, campaignId);
    const member = await this.findMember(campaignId, memberId);
    if (!member) throw memberNotFound();
    if (member.characterId === null) throw noCharacterChosen();
    const character = await this.characters.get(member.characterId);
    if (memberId === userId) return character;
    return { ...character, state: { ...character.state, notes: "" } };
  }

  /**
   * The player who brings this character to the game, or `null` if it is not in the game: the
   * table only reads and writes the sheets of the game's characters (ARCH-14, SEC-07).
   */
  async characterOwnerIn(campaignId: string, characterId: string): Promise<string | null> {
    if (!UUID.test(campaignId)) return null;
    const [row] = await this.db
      .select({ userId: campaignMembers.userId })
      .from(campaignMembers)
      .where(
        and(
          eq(campaignMembers.campaignId, campaignId),
          eq(campaignMembers.characterId, characterId),
        ),
      )
      .limit(1);
    return row?.userId ?? null;
  }

  /** Draws a new invite code (GM only): the old one stops working, and closed invitations reopen. */
  async regenerateInviteCode(userId: string, campaignId: string): Promise<Campaign> {
    await this.requireGm(userId, campaignId);
    for (let attempt = 1; ; attempt += 1) {
      try {
        await this.setInviteCode(campaignId, newInviteCode());
        this.events.changed(campaignId);
        return this.get(userId, campaignId);
      } catch (error) {
        if (!isUniqueViolation(error) || attempt >= MAX_CODE_ATTEMPTS) throw error;
      }
    }
  }

  /** Closes invitations (GM only): no code works until the GM draws a new one. */
  async closeInvitations(userId: string, campaignId: string): Promise<Campaign> {
    await this.requireGm(userId, campaignId);
    await this.setInviteCode(campaignId, null);
    this.events.changed(campaignId);
    return this.get(userId, campaignId);
  }

  /** Removes a player and blocks them (GM only): the invite code no longer lets them back in. */
  async banMember(userId: string, campaignId: string, memberId: string): Promise<Campaign> {
    await this.requireGm(userId, campaignId);
    const target = await this.findMember(campaignId, memberId);
    if (!target || target.role !== "player") throw memberNotFound();
    await this.db.transaction(async (tx) => {
      await tx
        .delete(campaignMembers)
        .where(
          and(eq(campaignMembers.campaignId, campaignId), eq(campaignMembers.userId, memberId)),
        );
      await tx.insert(campaignBans).values({ campaignId, userId: memberId }).onConflictDoNothing();
    });
    this.events.changed(campaignId);
    return this.get(userId, campaignId);
  }

  /** Unblocks a player (GM only): they can join again with the invite code. */
  async unbanMember(userId: string, campaignId: string, memberId: string): Promise<void> {
    await this.requireGm(userId, campaignId);
    const removed = await this.db
      .delete(campaignBans)
      .where(and(eq(campaignBans.campaignId, campaignId), eq(campaignBans.userId, memberId)))
      .returning({ userId: campaignBans.userId });
    if (removed.length === 0) throw banNotFound();
    this.events.changed(campaignId);
  }

  /**
   * Every member of the game with their role and display name, for the table's directory
   * (ARCH-14). Empty for an unknown game or an identifier that is not a game's.
   */
  async tableMembersOf(
    campaignId: string,
  ): Promise<
    { userId: string; role: CampaignRole; displayName: string; characterId: string | null }[]
  > {
    if (!UUID.test(campaignId)) return [];
    const rows = await this.db
      .select({
        userId: campaignMembers.userId,
        role: campaignMembers.role,
        displayName: users.displayName,
        characterId: campaignMembers.characterId,
      })
      .from(campaignMembers)
      .innerJoin(users, eq(users.id, campaignMembers.userId))
      .where(eq(campaignMembers.campaignId, campaignId));
    return rows.map((row) => ({ ...row, role: toRole(row.role) }));
  }

  /** The settings the table applies, or `null` for an unknown game. For the table (ARCH-14). */
  async tableSettingsOf(campaignId: string): Promise<{ playersMoveTokens: boolean } | null> {
    if (!UUID.test(campaignId)) return null;
    const [row] = await this.db
      .select({ playersMoveTokens: campaigns.playersMoveTokens })
      .from(campaigns)
      .where(eq(campaigns.id, campaignId))
      .limit(1);
    return row ?? null;
  }

  /** The user's role in the game, or `null` if they are not a member. For the table (ARCH-14). */
  async roleOf(userId: string, campaignId: string): Promise<CampaignRole | null> {
    const member = await this.findMember(campaignId, userId);
    return member ? member.role : null;
  }

  private async setInviteCode(campaignId: string, inviteCode: string | null): Promise<void> {
    await this.db
      .update(campaigns)
      .set({ inviteCode, updatedAt: new Date() })
      .where(eq(campaigns.id, campaignId));
  }

  /** Blocked players, most recently blocked first (for the GM). */
  private async bans(campaignId: string): Promise<CampaignBan[]> {
    const rows = await this.db
      .select({
        userId: campaignBans.userId,
        displayName: users.displayName,
        bannedAt: campaignBans.bannedAt,
      })
      .from(campaignBans)
      .innerJoin(users, eq(users.id, campaignBans.userId))
      .where(eq(campaignBans.campaignId, campaignId))
      .orderBy(desc(campaignBans.bannedAt), asc(campaignBans.userId));
    return rows.map((row) => ({ ...row, bannedAt: row.bannedAt.toISOString() }));
  }

  private async requireGm(userId: string, campaignId: string): Promise<void> {
    const { role } = await this.membership(userId, campaignId);
    if (role !== "gm") throw gmOnly();
  }

  private async membership(
    userId: string,
    campaignId: string,
  ): Promise<{ campaign: CampaignRow; role: CampaignRole }> {
    const [row] = await this.db
      .select({ campaign: campaigns, role: campaignMembers.role })
      .from(campaignMembers)
      .innerJoin(campaigns, eq(campaigns.id, campaignMembers.campaignId))
      .where(and(eq(campaignMembers.campaignId, campaignId), eq(campaignMembers.userId, userId)))
      .limit(1);
    if (!row) throw campaignNotFound();
    return { campaign: row.campaign, role: toRole(row.role) };
  }

  private async findMember(
    campaignId: string,
    userId: string,
  ): Promise<{ role: CampaignRole; characterId: string | null } | undefined> {
    const [row] = await this.db
      .select({ role: campaignMembers.role, characterId: campaignMembers.characterId })
      .from(campaignMembers)
      .where(and(eq(campaignMembers.campaignId, campaignId), eq(campaignMembers.userId, userId)))
      .limit(1);
    return row ? { ...row, role: toRole(row.role) } : undefined;
  }

  /** Members, GM first, then players in their order of arrival. */
  private async members(campaignId: string): Promise<CampaignMember[]> {
    const rows = await this.db
      .select({
        userId: campaignMembers.userId,
        displayName: users.displayName,
        role: campaignMembers.role,
        characterId: campaignMembers.characterId,
        joinedAt: campaignMembers.joinedAt,
      })
      .from(campaignMembers)
      .innerJoin(users, eq(users.id, campaignMembers.userId))
      .where(eq(campaignMembers.campaignId, campaignId))
      .orderBy(asc(campaignMembers.joinedAt), asc(campaignMembers.userId));
    const characters = await this.characters.summariesOf(
      rows.flatMap((row) => (row.characterId === null ? [] : [row.characterId])),
    );
    const members = rows.map(({ characterId, ...row }) => ({
      ...row,
      role: toRole(row.role),
      character: characterId === null ? null : (characters.get(characterId) ?? null),
      joinedAt: row.joinedAt.toISOString(),
    }));
    return [...members.filter((m) => m.role === "gm"), ...members.filter((m) => m.role !== "gm")];
  }

  private toCampaign(
    campaign: CampaignRow,
    myRole: CampaignRole,
    members: CampaignMember[],
    bans: CampaignBan[] | null,
  ): Campaign {
    return {
      id: campaign.id,
      name: campaign.name,
      description: campaign.description,
      maxPlayers: campaign.maxPlayers,
      playersMoveTokens: campaign.playersMoveTokens,
      myRole,
      members,
      // Every member may share the invitation; only the GM regenerates or closes it.
      inviteCode: campaign.inviteCode,
      bans,
      createdAt: campaign.createdAt.toISOString(),
    };
  }
}
