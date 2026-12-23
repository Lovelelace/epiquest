import type { DatabaseConnection } from "@epiquest/db";
import { Logger, Module, type Provider } from "@nestjs/common";
import { DATABASE } from "../../shared/database/database.module.js";
import { AuthModule } from "../auth/auth.module.js";
import { CampaignEvents } from "../campaigns/campaign-events.js";
import { CampaignsModule } from "../campaigns/campaigns.module.js";
import { MapAccess } from "./map-access.js";
import { MapsController } from "./maps.controller.js";
import { DrizzleMapRepository, MAP_REPOSITORY } from "./maps.repository.js";
import { MapsService } from "./maps.service.js";

const logger = new Logger("MapsModule");

const forgetDeletedGames: Provider = {
  provide: Symbol("FORGET_DELETED_MAPS"),
  inject: [MapsService, CampaignEvents],
  useFactory: (maps: MapsService, events: CampaignEvents) =>
    events.onDeleted((campaignId) => {
      maps.removeCampaign(campaignId).catch((error: unknown) => {
        logger.warn(`Could not delete the maps of game ${campaignId}: ${String(error)}`);
      });
    }),
};

/** Map library and background images (ADR 0007). The table uses `MapsService` and `MapAccess`. */
@Module({
  imports: [AuthModule, CampaignsModule],
  controllers: [MapsController],
  providers: [
    MapsService,
    MapAccess,
    forgetDeletedGames,
    {
      provide: MAP_REPOSITORY,
      inject: [DATABASE],
      useFactory: (connection: DatabaseConnection) => new DrizzleMapRepository(connection.db),
    },
  ],
  exports: [MapsService, MapAccess],
})
export class MapsModule {}
