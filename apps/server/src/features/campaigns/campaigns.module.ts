import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { CharactersModule } from "../characters/characters.module.js";
import { CampaignEvents } from "./campaign-events.js";
import { CAMPAIGN_LIMITERS, createCampaignLimiters } from "./campaign-limits.js";
import { campaignsDatabaseProvider } from "./campaigns-database.js";
import { CampaignsController } from "./campaigns.controller.js";
import { CampaignsService } from "./campaigns.service.js";
import { InvitationsController } from "./invitations.controller.js";
import { InvitationsService } from "./invitations.service.js";
import { LobbyGateway } from "./lobby.gateway.js";

/** Games (campaigns), their settings, members and invitations, and the lobby's real time. */
@Module({
  imports: [AuthModule, CharactersModule],
  controllers: [CampaignsController, InvitationsController],
  providers: [
    CampaignsService,
    InvitationsService,
    CampaignEvents,
    LobbyGateway,
    campaignsDatabaseProvider,
    { provide: CAMPAIGN_LIMITERS, useFactory: () => createCampaignLimiters() },
  ],
  exports: [CampaignsService, CampaignEvents],
})
export class CampaignsModule {}
