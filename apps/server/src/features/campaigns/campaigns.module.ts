import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { campaignsDatabaseProvider } from "./campaigns-database.js";
import { CampaignsController } from "./campaigns.controller.js";
import { CampaignsService } from "./campaigns.service.js";

/** Games (campaigns), their settings and their members. */
@Module({
  imports: [AuthModule],
  controllers: [CampaignsController],
  providers: [CampaignsService, campaignsDatabaseProvider],
  exports: [CampaignsService],
})
export class CampaignsModule {}
