import type { DatabaseConnection, SrdDatabase } from "@epiquest/db";
import type { RollDie } from "@epiquest/rules";
import { Module } from "@nestjs/common";
import { DATABASE } from "../../shared/database/database.module.js";
import { RandomModule, ROLL_DIE } from "../../shared/random/random.module.js";
import { AuthModule } from "../auth/auth.module.js";
import { CampaignsModule } from "../campaigns/campaigns.module.js";
import { CampaignsService } from "../campaigns/campaigns.service.js";
import { CAMPAIGN_MEMBERSHIP, CampaignDirectory } from "./campaign-membership.js";
import { createDemoTableState } from "./demo-table.js";
import { DICE_ROLLER, EngineDiceRoller } from "./dice-roller.js";
import { TableGateway } from "./table.gateway.js";
import {
  DatabaseTableStateStore,
  InMemoryTableStateStore,
  TABLE_DATABASE,
  TABLE_STATE_STORE,
  TableStates,
} from "./table-state.store.js";

/**
 * GM / player synchronization. The session cookie says who connects; the games feature says
 * who belongs to which game. The demo campaign stays in memory, with its demo users; every
 * other game's table is saved in the database (ADR 0006).
 */
@Module({
  imports: [RandomModule, AuthModule, CampaignsModule],
  providers: [
    TableGateway,
    {
      provide: CAMPAIGN_MEMBERSHIP,
      inject: [CampaignsService],
      useFactory: (campaigns: CampaignsService) => new CampaignDirectory(campaigns),
    },
    {
      provide: DICE_ROLLER,
      inject: [ROLL_DIE],
      useFactory: (rollDie: RollDie) => new EngineDiceRoller(rollDie),
    },
    {
      provide: TABLE_DATABASE,
      inject: [DATABASE],
      useFactory: (connection: DatabaseConnection): SrdDatabase => connection.db,
    },
    {
      provide: TABLE_STATE_STORE,
      inject: [TABLE_DATABASE],
      useFactory: (db: SrdDatabase) =>
        new TableStates(
          new InMemoryTableStateStore([createDemoTableState()]),
          new DatabaseTableStateStore(db),
        ),
    },
  ],
})
export class TableModule {}
