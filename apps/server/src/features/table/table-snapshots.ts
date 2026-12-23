import { randomUUID } from "node:crypto";
import { schema, type SrdDatabase } from "@epiquest/db";
import type { CampaignId, TableSnapshotSummary, TableState } from "@epiquest/schemas";
import { and, desc, eq, sql } from "drizzle-orm";

/** Save points of the tables: copies of a whole state the GM can go back to. */
export interface TableSnapshots {
  /** The campaign's save points, newest first. */
  list(campaignId: CampaignId): Promise<TableSnapshotSummary[]>;
  count(campaignId: CampaignId): Promise<number>;
  /** Stores a copy of the state; returns its id. */
  create(name: string, state: TableState): Promise<string>;
  /** The saved state, as stored (the caller validates it), or `null`. */
  stateOf(campaignId: CampaignId, snapshotId: string): Promise<unknown>;
  /** `false` if there was no such save point. */
  remove(campaignId: CampaignId, snapshotId: string): Promise<boolean>;
  /** Deletes every save point of the campaign (the game was deleted). */
  removeAll(campaignId: CampaignId): Promise<void>;
  /** Whether a save point of the campaign shows this map picture. */
  usesImage(campaignId: CampaignId, imageId: string): Promise<boolean>;
}

export const TABLE_SNAPSHOTS = Symbol("TABLE_SNAPSHOTS");

const { tableSnapshots } = schema;

/** The `table_snapshots` table. */
export class DrizzleTableSnapshots implements TableSnapshots {
  constructor(private readonly db: SrdDatabase) {}

  async list(campaignId: CampaignId): Promise<TableSnapshotSummary[]> {
    const rows = await this.db
      .select({
        id: tableSnapshots.id,
        name: tableSnapshots.name,
        createdAt: tableSnapshots.createdAt,
      })
      .from(tableSnapshots)
      .where(eq(tableSnapshots.campaignId, campaignId))
      .orderBy(desc(tableSnapshots.createdAt));
    return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
  }

  async count(campaignId: CampaignId): Promise<number> {
    const [row] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(tableSnapshots)
      .where(eq(tableSnapshots.campaignId, campaignId));
    return row?.count ?? 0;
  }

  async create(name: string, state: TableState): Promise<string> {
    const [row] = await this.db
      .insert(tableSnapshots)
      .values({ campaignId: state.campaignId, name, state })
      .returning({ id: tableSnapshots.id });
    return row!.id;
  }

  async stateOf(campaignId: CampaignId, snapshotId: string): Promise<unknown> {
    const [row] = await this.db
      .select({ state: tableSnapshots.state })
      .from(tableSnapshots)
      .where(and(eq(tableSnapshots.campaignId, campaignId), eq(tableSnapshots.id, snapshotId)));
    return row?.state ?? null;
  }

  async remove(campaignId: CampaignId, snapshotId: string): Promise<boolean> {
    const rows = await this.db
      .delete(tableSnapshots)
      .where(and(eq(tableSnapshots.campaignId, campaignId), eq(tableSnapshots.id, snapshotId)))
      .returning({ id: tableSnapshots.id });
    return rows.length > 0;
  }

  async removeAll(campaignId: CampaignId): Promise<void> {
    await this.db.delete(tableSnapshots).where(eq(tableSnapshots.campaignId, campaignId));
  }

  async usesImage(campaignId: CampaignId, imageId: string): Promise<boolean> {
    const rows = await this.db
      .select({ id: tableSnapshots.id })
      .from(tableSnapshots)
      .where(
        and(
          eq(tableSnapshots.campaignId, campaignId),
          sql`${tableSnapshots.state} -> 'map' ->> 'backgroundImageId' = ${imageId}`,
        ),
      )
      .limit(1);
    return rows.length > 0;
  }
}

/** Save points in memory, for tests. */
export class InMemoryTableSnapshots implements TableSnapshots {
  private readonly snapshots: {
    summary: TableSnapshotSummary;
    campaignId: string;
    state: TableState;
  }[] = [];

  list(campaignId: CampaignId): Promise<TableSnapshotSummary[]> {
    return Promise.resolve(
      this.snapshots
        .filter((item) => item.campaignId === campaignId)
        .map((item) => item.summary)
        .reverse(),
    );
  }

  async count(campaignId: CampaignId): Promise<number> {
    return (await this.list(campaignId)).length;
  }

  create(name: string, state: TableState): Promise<string> {
    const id = randomUUID();
    this.snapshots.push({
      summary: { id, name, createdAt: new Date().toISOString() },
      campaignId: state.campaignId,
      state: structuredClone(state),
    });
    return Promise.resolve(id);
  }

  stateOf(campaignId: CampaignId, snapshotId: string): Promise<unknown> {
    const found = this.snapshots.find(
      (item) => item.campaignId === campaignId && item.summary.id === snapshotId,
    );
    return Promise.resolve(found === undefined ? null : structuredClone(found.state));
  }

  remove(campaignId: CampaignId, snapshotId: string): Promise<boolean> {
    const index = this.snapshots.findIndex(
      (item) => item.campaignId === campaignId && item.summary.id === snapshotId,
    );
    if (index === -1) return Promise.resolve(false);
    this.snapshots.splice(index, 1);
    return Promise.resolve(true);
  }

  removeAll(campaignId: CampaignId): Promise<void> {
    for (let i = this.snapshots.length - 1; i >= 0; i -= 1)
      if (this.snapshots[i]?.campaignId === campaignId) this.snapshots.splice(i, 1);
    return Promise.resolve();
  }

  usesImage(campaignId: CampaignId, imageId: string): Promise<boolean> {
    return Promise.resolve(
      this.snapshots.some(
        (item) => item.campaignId === campaignId && item.state.map.backgroundImageId === imageId,
      ),
    );
  }
}
