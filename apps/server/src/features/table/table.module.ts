import type { RollDie } from "@epiquest/rules";
import { Module, type DynamicModule } from "@nestjs/common";
import { CharactersModule } from "../characters/characters.module.js";
import { CharacterLifeService } from "../characters/character-life.service.js";
import { CharactersService } from "../characters/characters.service.js";
import {
  CHARACTER_SHEETS,
  CharactersServiceSheets,
  type CharacterSheets,
} from "./character-sheets.js";
import { CAMPAIGN_MEMBERSHIP, DemoCampaignMembership } from "./campaign-membership.js";
import { createDemoTableState } from "./demo-table.js";
import { RandomModule, ROLL_DIE } from "../../shared/random/random.module.js";
import { DICE_ROLLER, EngineDiceRoller } from "./dice-roller.js";
import { TableGateway } from "./table.gateway.js";
import type { DatabaseConnection } from "@epiquest/db";
import { DATABASE } from "../../shared/database/database.module.js";
import { DrizzleTableStateRepository, TABLE_STATE_REPOSITORY } from "./table-state.repository.js";
import {
  DrizzleTableSnapshots,
  InMemoryTableSnapshots,
  TABLE_SNAPSHOTS,
} from "./table-snapshots.js";
import {
  DEFAULT_TABLE_STATES,
  InMemoryTableStateStore,
  PersistentTableStateStore,
  TABLE_STATE_STORE,
  type TableStateStore,
} from "./table-state.store.js";

/**
 * GM / player synchronization. Rolls go through the dice engine; character tokens read their
 * sheet through the characters feature; tables are saved in the database. Accounts and maps do not exist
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
  ],
})
export class TableModule {
  /** The application's table: character tokens read their sheet in the characters feature. */
  static withCharacters(): DynamicModule {
    return {
      module: TableModule,
      imports: [CharactersModule],
      providers: [
        // Tables saved in the database (DatabaseModule is global).
        {
          provide: TABLE_STATE_REPOSITORY,
          inject: [DATABASE],
          useFactory: (connection: DatabaseConnection) =>
            new DrizzleTableStateRepository(connection.db),
        },
        { provide: DEFAULT_TABLE_STATES, useFactory: () => [createDemoTableState()] },
        { provide: TABLE_STATE_STORE, useClass: PersistentTableStateStore },
        {
          provide: TABLE_SNAPSHOTS,
          inject: [DATABASE],
          useFactory: (connection: DatabaseConnection) => new DrizzleTableSnapshots(connection.db),
        },
        {
          provide: CHARACTER_SHEETS,
          inject: [CharactersService, CharacterLifeService],
          useFactory: (characters: CharactersService, life: CharacterLifeService) =>
            new CharactersServiceSheets(characters, life),
        },
      ],
    };
  }

  /** A table whose character sheets come from elsewhere, such as a test's stand-in. */
  static withSheets(
    sheets: CharacterSheets,
    store: TableStateStore = new InMemoryTableStateStore([createDemoTableState()]),
  ): DynamicModule {
    return {
      module: TableModule,
      providers: [
        { provide: CHARACTER_SHEETS, useValue: sheets },
        { provide: TABLE_STATE_STORE, useValue: store },
        { provide: TABLE_SNAPSHOTS, useValue: new InMemoryTableSnapshots() },
      ],
    };
  }
}
