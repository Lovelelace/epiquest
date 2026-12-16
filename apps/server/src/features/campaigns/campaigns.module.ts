import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { CAMPAIGN_LIMITERS, createCampaignLimiters } from "./campaign-limits.js";
import { campaignsDatabaseProvider } from "./campaigns-database.js";
import { CampaignsController } from "./campaigns.controller.js";
import { CampaignsService } from "./campaigns.service.js";
import { InvitationsController } from "./invitations.controller.js";
import { InvitationsService } from "./invitations.service.js";

/** Games (campaigns), their settings, their members and their invitations. */
@Module({
  imports: [AuthModule],
  controllers: [CampaignsController, InvitationsController],
  providers: [
    CampaignsService,
    InvitationsService,
    campaignsDatabaseProvider,
    { provide: CAMPAIGN_LIMITERS, useFactory: () => createCampaignLimiters() },
  ],
  exports: [CampaignsService],
})
export class CampaignsModule {}
