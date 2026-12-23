import type { RollDie } from "@epiquest/rules";
import { Logger, Module, type DynamicModule, type Provider } from "@nestjs/common";
import { CharactersModule } from "../characters/characters.module.js";
import { CharacterLifeService } from "../characters/character-life.service.js";
import { CharactersService } from "../characters/characters.service.js";
import {
  CHARACTER_SHEETS,
  CharactersServiceSheets,
  type CharacterSheets,
} from "./character-sheets.js";
import {
  CAMPAIGN_MEMBERSHIP,
  CampaignDirectory,
  DemoCampaignMembership,
} from "./campaign-membership.js";
import { AuthModule } from "../auth/auth.module.js";
import { AuthService } from "../auth/auth.service.js";
import { CampaignEvents } from "../campaigns/campaign-events.js";
import { CampaignsModule } from "../campaigns/campaigns.module.js";
import { CampaignsService } from "../campaigns/campaigns.service.js";
import { accountsFrom, NoAccounts, TABLE_ACCOUNTS } from "./table-accounts.js";
import { createDemoTableState } from "./demo-table.js";
import { RandomModule, ROLL_DIE } from "../../shared/random/random.module.js";
import { DICE_ROLLER, EngineDiceRoller } from "./dice-roller.js";
import { TableGateway } from "./table.gateway.js";
import { MapsModule } from "../maps/maps.module.js";
import { MapsService } from "../maps/maps.service.js";
import { TableBackgroundController } from "./table-background.controller.js";
import { InMemoryTableMaps, TABLE_MAPS, tableUsesImage, type TableMaps } from "./table-maps.js";
import type { DatabaseConnection } from "@epiquest/db";
import { DATABASE } from "../../shared/database/database.module.js";
import { DrizzleTableStateRepository, TABLE_STATE_REPOSITORY } from "./table-state.repository.js";
import {
  DrizzleTableSnapshots,
  InMemoryTableSnapshots,
  TABLE_SNAPSHOTS,
  type TableSnapshots,
} from "./table-snapshots.js";
import {
  DEFAULT_TABLE_STATES,
  InMemoryTableStateStore,
  PersistentTableStateStore,
  TABLE_STATE_STORE,
  type TableStateStore,
} from "./table-state.store.js";

const logger = new Logger("TableModule");

/** A deleted game's table and save points are deleted with it, in memory and in the database. */
const forgetDeletedTables: Provider = {
  provide: Symbol("FORGET_DELETED_TABLES"),
  inject: [TABLE_STATE_STORE, TABLE_SNAPSHOTS, CampaignEvents],
  useFactory: (store: TableStateStore, snapshots: TableSnapshots, events: CampaignEvents) =>
    events.onDeleted((campaignId) => {
      Promise.all([store.forget(campaignId), snapshots.removeAll(campaignId)]).catch(
        (error: unknown) =>
          logger.warn(`Could not delete the table of game ${campaignId}: ${String(error)}`),
      );
    }),
};

/**
 * GM / player synchronization. Rolls go through the dice engine; character tokens read their
 * sheet through the characters feature and place the maps of the maps feature; tables are saved
 * in the database. The session cookie says who connects and the games feature who belongs to
 * which game; the demo campaign keeps its demo users.
 */
@Module({
  imports: [RandomModule],
  providers: [
    TableGateway,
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
      imports: [CharactersModule, AuthModule, CampaignsModule, MapsModule],
      controllers: [TableBackgroundController],
      providers: [
        { provide: TABLE_MAPS, useExisting: MapsService },
        {
          provide: Symbol("KEEP_TABLE_PICTURES"),
          inject: [MapsService, TABLE_STATE_STORE, TABLE_SNAPSHOTS],
          useFactory: (maps: MapsService, store: TableStateStore, snapshots: TableSnapshots) =>
            maps.addImageUseCheck(tableUsesImage(store, snapshots)),
        },
        {
          provide: CAMPAIGN_MEMBERSHIP,
          inject: [CampaignsService],
          useFactory: (campaigns: CampaignsService) => new CampaignDirectory(campaigns),
        },
        {
          provide: TABLE_ACCOUNTS,
          inject: [AuthService, CampaignEvents],
          useFactory: (auth: AuthService, events: CampaignEvents) => accountsFrom(auth, events),
        },
        // Tables saved in the database (DatabaseModule is global).
        {
          provide: TABLE_STATE_REPOSITORY,
          inject: [DATABASE],
          useFactory: (connection: DatabaseConnection) =>
            new DrizzleTableStateRepository(connection.db),
        },
        { provide: DEFAULT_TABLE_STATES, useFactory: () => [createDemoTableState()] },
        { provide: TABLE_STATE_STORE, useClass: PersistentTableStateStore },
        forgetDeletedTables,
        {
          provide: TABLE_SNAPSHOTS,
          inject: [DATABASE],
          useFactory: (connection: DatabaseConnection) => new DrizzleTableSnapshots(connection.db),
        },
        {
          provide: CHARACTER_SHEETS,
          inject: [CharactersService, CharacterLifeService, CampaignsService],
          useFactory: (
            characters: CharactersService,
            life: CharacterLifeService,
            campaigns: CampaignsService,
          ) => new CharactersServiceSheets(characters, life, campaigns),
        },
      ],
    };
  }

  /**
   * A table whose character sheets come from elsewhere, such as a test's stand-in. Only the demo
   * campaign and its demo users, unless `withGames`: then accounts and games are the real ones
   * (the caller provides their databases).
   */
  static withSheets(
    sheets: CharacterSheets,
    store: TableStateStore = new InMemoryTableStateStore([createDemoTableState()]),
    {
      withGames = false,
      maps = new InMemoryTableMaps(),
    }: { withGames?: boolean; maps?: TableMaps } = {},
  ): DynamicModule {
    return {
      module: TableModule,
      imports: withGames ? [AuthModule, CampaignsModule] : [],
      providers: [
        withGames
          ? {
              provide: CAMPAIGN_MEMBERSHIP,
              inject: [CampaignsService],
              useFactory: (campaigns: CampaignsService) => new CampaignDirectory(campaigns),
            }
          : { provide: CAMPAIGN_MEMBERSHIP, useClass: DemoCampaignMembership },
        withGames
          ? {
              provide: TABLE_ACCOUNTS,
              inject: [AuthService, CampaignEvents],
              useFactory: (auth: AuthService, events: CampaignEvents) => accountsFrom(auth, events),
            }
          : { provide: TABLE_ACCOUNTS, useValue: NoAccounts },
        { provide: CHARACTER_SHEETS, useValue: sheets },
        { provide: TABLE_STATE_STORE, useValue: store },
        ...(withGames ? [forgetDeletedTables] : []),
        { provide: TABLE_SNAPSHOTS, useValue: new InMemoryTableSnapshots() },
        { provide: TABLE_MAPS, useValue: maps },
      ],
    };
  }
}
