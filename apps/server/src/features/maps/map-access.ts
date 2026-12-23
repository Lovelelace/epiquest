import type { CampaignId } from "@epiquest/schemas";
import { ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import type { Request } from "express";
import { AuthService } from "../auth/auth.service.js";
import type { SessionHeaders } from "../auth/request-token.js";
import { CampaignsService } from "../campaigns/campaigns.service.js";
import {
  DEMO_CAMPAIGN_ID,
  DemoCampaignMembership,
  type CampaignRole,
} from "../table/campaign-membership.js";

/** Who sends a request: the session in its headers, and the demo user named in the address. */
export interface Requester {
  headers: SessionHeaders;
  demoUser: string | undefined;
}

export function requesterOf(request: Request): Requester {
  const user = request.query.user;
  return { headers: request.headers, demoUser: typeof user === "string" ? user : undefined };
}

/**
 * The same rule as the table: in the demo campaign, the demo user of the address; in every other
 * game, the signed-in account and its role in the games feature (SEC-07).
 */
@Injectable()
export class MapAccess {
  private readonly demo = new DemoCampaignMembership();

  constructor(
    private readonly auth: AuthService,
    private readonly campaigns: CampaignsService,
  ) {}

  async roleOf(requester: Requester, campaignId: CampaignId): Promise<CampaignRole> {
    const role =
      campaignId === DEMO_CAMPAIGN_ID
        ? this.demoRole(requester.demoUser, campaignId)
        : await this.accountRole(requester.headers, campaignId);
    if (role === null) {
      throw new ForbiddenException({
        code: "NOT_A_MEMBER",
        message: "You are not a member of this campaign.",
      });
    }
    return role;
  }

  async assertGameMaster(requester: Requester, campaignId: CampaignId): Promise<void> {
    if ((await this.roleOf(requester, campaignId)) !== "gm") {
      throw new ForbiddenException({ code: "FORBIDDEN", message: "Only the GM can do this." });
    }
  }

  private demoRole(demoUser: string | undefined, campaignId: CampaignId): CampaignRole | null {
    if (demoUser === undefined || demoUser.trim() === "") throw unauthenticated();
    return this.demo.roleOf(demoUser, campaignId);
  }

  private async accountRole(
    headers: SessionHeaders,
    campaignId: CampaignId,
  ): Promise<CampaignRole | null> {
    const account = await this.auth.optionalAccountForHeaders(headers);
    if (account === null) throw unauthenticated();
    return this.campaigns.roleOf(account.id, campaignId);
  }
}

const unauthenticated = () =>
  new UnauthorizedException({ code: "UNAUTHENTICATED", message: "Sign in first." });
