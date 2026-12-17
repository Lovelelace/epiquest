import { Module } from "@nestjs/common";
import { AuthModule } from "./features/auth/auth.module.js";
import { CampaignsModule } from "./features/campaigns/campaigns.module.js";
import { CharactersModule } from "./features/characters/characters.module.js";
import { DiceModule } from "./features/dice/dice.module.js";
import { MapsModule } from "./features/maps/maps.module.js";
import { SrdModule } from "./features/srd/srd.module.js";
import { TableModule } from "./features/table/table.module.js";
import { ConfigModule } from "./shared/config/config.module.js";
import { DatabaseModule } from "./shared/database/database.module.js";
import { HealthModule } from "./shared/health/health.module.js";
import { RandomModule } from "./shared/random/random.module.js";
import { RealtimeModule } from "./shared/realtime/realtime.module.js";

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    HealthModule,
    RealtimeModule,
    RandomModule,
    // Feature modules: one per folder in src/features/
    AuthModule,
    CampaignsModule,
    SrdModule,
    CharactersModule,
    MapsModule,
    TableModule.withCharacters(),
    DiceModule,
  ],
})
export class AppModule {}
