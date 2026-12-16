import { schema, type SrdDatabase } from "@epiquest/db";
import { tableStateSchema, type CampaignId, type TableState } from "@epiquest/schemas";
import { eq } from "drizzle-orm";
import { blankTableState } from "./blank-table.js";
import { DEMO_CAMPAIGN_ID } from "./campaign-membership.js";

const { campaignTables } = schema;

/**
 * Access to a campaign's table state. Synchronization only knows this interface (ARCH-14);
 * the gateway asks for a state once it has checked that the user is a member.
 */
export interface TableStateStore {
  /** The campaign's table; a campaign nobody has played yet gets a blank one. */
  get(campaignId: CampaignId): Promise<TableState | undefined>;
  save(state: TableState): Promise<void>;
}

export const TABLE_STATE_STORE = Symbol("TABLE_STATE_STORE");

/** Injection token for the tables database (replaced by PGlite in tests). */
export const TABLE_DATABASE = Symbol("TABLE_DATABASE");

/** States kept in memory: the demo table (reset when the server restarts), and tests. */
export class InMemoryTableStateStore implements TableStateStore {
  private readonly states = new Map<CampaignId, TableState>();

  constructor(initialStates: readonly TableState[] = []) {
    for (const state of initialStates) this.states.set(state.campaignId, state);
  }

  get(campaignId: CampaignId): Promise<TableState | undefined> {
    return Promise.resolve(this.states.get(campaignId));
  }

  save(state: TableState): Promise<void> {
    this.states.set(state.campaignId, state);
    return Promise.resolve();
  }
}

/**
 * The games' tables in PostgreSQL, one JSON document per game (ADR 0006). A stored document is
 * checked against the contract when read back (DATA-05); a game with none yet gets a blank
 * table, written at its first action.
 */
export class DatabaseTableStateStore implements TableStateStore {
  constructor(private readonly db: SrdDatabase) {}

  async get(campaignId: CampaignId): Promise<TableState> {
    const [row] = await this.db
      .select({ state: campaignTables.state })
      .from(campaignTables)
      .where(eq(campaignTables.campaignId, campaignId))
      .limit(1);
    return row ? tableStateSchema.parse(row.state) : blankTableState(campaignId);
  }

  async save(state: TableState): Promise<void> {
    const values = { state, revision: state.revision, updatedAt: new Date() };
    await this.db
      .insert(campaignTables)
      .values({ campaignId: state.campaignId, ...values })
      .onConflictDoUpdate({ target: campaignTables.campaignId, set: values });
  }
}

/** The demo table in memory, every other game's table in the database. */
export class TableStates implements TableStateStore {
  constructor(
    private readonly demo: TableStateStore,
    private readonly games: TableStateStore,
  ) {}

  get(campaignId: CampaignId): Promise<TableState | undefined> {
    return (campaignId === DEMO_CAMPAIGN_ID ? this.demo : this.games).get(campaignId);
  }

  save(state: TableState): Promise<void> {
    return (state.campaignId === DEMO_CAMPAIGN_ID ? this.demo : this.games).save(state);
  }
}
