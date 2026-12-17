import { schema, type SrdDatabase } from "@epiquest/db";
import type { TableState } from "@epiquest/schemas";
import { eq, lt, sql } from "drizzle-orm";

/** Where the tables are kept between two runs of the server. */
export interface TableStateRepository {
  /** Every stored state, as saved: the store validates them. */
  loadAll(): Promise<unknown[]>;
  /** Stores a state, unless a newer revision of this table is already there. */
  upsert(state: TableState): Promise<void>;
  /** Deletes a campaign's table (the game was deleted). */
  delete(campaignId: string): Promise<void>;
}

export const TABLE_STATE_REPOSITORY = Symbol("TABLE_STATE_REPOSITORY");

const { tableStates } = schema;

/** The `table_states` table: one JSON document per campaign. */
export class DrizzleTableStateRepository implements TableStateRepository {
  constructor(private readonly db: SrdDatabase) {}

  async loadAll(): Promise<unknown[]> {
    const rows = await this.db.select({ state: tableStates.state }).from(tableStates);
    return rows.map((row) => row.state);
  }

  async upsert(state: TableState): Promise<void> {
    await this.db
      .insert(tableStates)
      .values({ campaignId: state.campaignId, revision: state.revision, state })
      .onConflictDoUpdate({
        target: tableStates.campaignId,
        set: {
          revision: sql`excluded.revision`,
          state: sql`excluded.state`,
          updatedAt: sql`now()`,
        },
        // A late write never replaces a newer state.
        setWhere: lt(tableStates.revision, sql`excluded.revision`),
      });
  }

  async delete(campaignId: string): Promise<void> {
    await this.db.delete(tableStates).where(eq(tableStates.campaignId, campaignId));
  }
}
