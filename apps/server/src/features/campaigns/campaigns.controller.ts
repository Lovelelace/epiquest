import {
  banMemberRequestSchema,
  campaignSchema,
  campaignSummarySchema,
  chooseCharacterRequestSchema,
  createCampaignRequestSchema,
  transferGmRequestSchema,
  updateCampaignRequestSchema,
  type Campaign,
  type CampaignSummary,
  type Character,
} from "@epiquest/schemas";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import { z } from "zod";
import { parseOrReject } from "../../shared/validation/parse-or-reject.js";
import { AuthService } from "../auth/auth.service.js";
import { banNotFound, campaignNotFound, memberNotFound } from "./campaign-errors.js";
import { CampaignsService } from "./campaigns.service.js";

const uuid = z.uuid();

/**
 * Games and their members. Every route needs a signed-in account (`401 UNAUTHENTICATED`
 * otherwise); the service checks membership and role.
 */
@Controller("campaigns")
export class CampaignsController {
  constructor(
    private readonly campaigns: CampaignsService,
    private readonly auth: AuthService,
  ) {}

  /** Creates a game: `{ "name", "description"?, "maxPlayers"?, "playersMoveTokens"? }`. */
  @Post()
  async create(@Req() request: Request, @Body() body: unknown): Promise<Campaign> {
    const userId = await this.userId(request);
    const input = parseOrReject(createCampaignRequestSchema, body, "Invalid game.");
    return campaignSchema.parse(await this.campaigns.create(userId, input));
  }

  /** The signed-in user's games. */
  @Get()
  async list(@Req() request: Request): Promise<CampaignSummary[]> {
    const games = await this.campaigns.list(await this.userId(request));
    return campaignSummarySchema.array().parse(games);
  }

  @Get(":id")
  async get(@Req() request: Request, @Param("id") id: string): Promise<Campaign> {
    return this.campaigns.get(await this.userId(request), campaignId(id));
  }

  /** Changes the settings (GM only): at least one of the creation fields. */
  @Patch(":id")
  async update(
    @Req() request: Request,
    @Param("id") id: string,
    @Body() body: unknown,
  ): Promise<Campaign> {
    const userId = await this.userId(request);
    const input = parseOrReject(updateCampaignRequestSchema, body, "Invalid settings.");
    return this.campaigns.update(userId, campaignId(id), input);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Req() request: Request, @Param("id") id: string): Promise<void> {
    await this.campaigns.delete(await this.userId(request), campaignId(id));
  }

  /** Removes a player (GM), or leaves the game (a player with their own identifier). */
  @Delete(":id/members/:userId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeMember(
    @Req() request: Request,
    @Param("id") id: string,
    @Param("userId") memberId: string,
  ): Promise<void> {
    if (!uuid.safeParse(memberId).success) throw memberNotFound();
    await this.campaigns.removeMember(await this.userId(request), campaignId(id), memberId);
  }

  /** A player's character for this game: `{ "characterId" }`, one of theirs, or `null`. */
  @Put(":id/character")
  async chooseCharacter(
    @Req() request: Request,
    @Param("id") id: string,
    @Body() body: unknown,
  ): Promise<Campaign> {
    const userId = await this.userId(request);
    const input = parseOrReject(chooseCharacterRequestSchema, body, "Invalid request.");
    return this.campaigns.chooseCharacter(userId, campaignId(id), input.characterId);
  }

  /** The sheet of a member's character, to read, for any member of the game. */
  @Get(":id/members/:userId/character")
  async memberCharacter(
    @Req() request: Request,
    @Param("id") id: string,
    @Param("userId") memberId: string,
  ): Promise<Character> {
    const userId = await this.userId(request);
    if (!uuid.safeParse(memberId).success) throw memberNotFound();
    return this.campaigns.memberCharacter(userId, campaignId(id), memberId);
  }

  /** Hands the GM role to a player: `{ "userId" }`. */
  @Post(":id/transfer-gm")
  @HttpCode(HttpStatus.OK)
  async transferGm(
    @Req() request: Request,
    @Param("id") id: string,
    @Body() body: unknown,
  ): Promise<Campaign> {
    const userId = await this.userId(request);
    const input = parseOrReject(transferGmRequestSchema, body, "Invalid request.");
    return this.campaigns.transferGm(userId, campaignId(id), input.userId);
  }

  /** Draws a new invite code (GM only): the old one stops working; closed invitations reopen. */
  @Post(":id/invite-code")
  @HttpCode(HttpStatus.OK)
  async regenerateInviteCode(@Req() request: Request, @Param("id") id: string): Promise<Campaign> {
    return this.campaigns.regenerateInviteCode(await this.userId(request), campaignId(id));
  }

  /** Closes invitations (GM only): `inviteCode` becomes `null`. */
  @Delete(":id/invite-code")
  async closeInvitations(@Req() request: Request, @Param("id") id: string): Promise<Campaign> {
    return this.campaigns.closeInvitations(await this.userId(request), campaignId(id));
  }

  /** Removes a player and blocks them (GM only): `{ "userId" }`. */
  @Post(":id/bans")
  @HttpCode(HttpStatus.OK)
  async ban(
    @Req() request: Request,
    @Param("id") id: string,
    @Body() body: unknown,
  ): Promise<Campaign> {
    const userId = await this.userId(request);
    const input = parseOrReject(banMemberRequestSchema, body, "Invalid request.");
    return this.campaigns.banMember(userId, campaignId(id), input.userId);
  }

  /** Unblocks a player (GM only). */
  @Delete(":id/bans/:userId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async unban(
    @Req() request: Request,
    @Param("id") id: string,
    @Param("userId") bannedId: string,
  ): Promise<void> {
    const userId = await this.userId(request);
    if (!uuid.safeParse(bannedId).success) throw banNotFound();
    await this.campaigns.unbanMember(userId, campaignId(id), bannedId);
  }

  private async userId(request: Request): Promise<string> {
    return (await this.auth.accountForCookies(request.headers.cookie)).id;
  }
}

/** A malformed identifier cannot be a game: same response as an unknown game. */
function campaignId(id: string): string {
  if (!uuid.safeParse(id).success) throw campaignNotFound();
  return id;
}
