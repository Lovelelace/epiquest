import type { RollDie } from "@epiquest/rules";
import { Module } from "@nestjs/common";
import { CAMPAIGN_MEMBERSHIP, DemoCampaignMembership } from "./campaign-membership.js";
import { createDemoTableState } from "./demo-table.js";
import { RandomModule, ROLL_DIE } from "../../shared/random/random.module.js";
import { DICE_ROLLER, EngineDiceRoller } from "./dice-roller.js";
import { TableGateway } from "./table.gateway.js";
import { InMemoryTableStateStore, TABLE_STATE_STORE } from "./table-state.store.js";

/**
 * GM / player synchronization. Rolls go through the dice engine. Accounts and maps do not exist
 * yet: their interfaces are provided by demo implementations (ARCH-16).
 */
@Module({
  imports: [RandomModule],
  providers: [
    TableGateway,
    { provide: CAMPAIGN_MEMBERSHIP, useClass: DemoCampaignMembership },
    {
      provide: DICE_ROLLER,
      inject: [ROLL_DIE],
      useFactory: (rollDie: RollDie) => new EngineDiceRoller(rollDie),
    },
    {
      provide: TABLE_STATE_STORE,
      useFactory: () => new InMemoryTableStateStore([createDemoTableState()]),
    },
  ],
})
export class TableModule {}
