import { PGlite } from "@electric-sql/pglite";
import { migrationsFolder, schema, type SrdDatabase } from "@epiquest/db";
import type { TableState } from "@epiquest/schemas";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createDemoTableState } from "./demo-table.js";
import {
  DrizzleTableStateRepository,
  type TableStateRepository,
} from "./table-state.repository.js";
import { PersistentTableStateStore } from "./table-state.store.js";

const demo = createDemoTableState();
const at = (revision: number): TableState => ({ ...demo, revision });

/** A repository in memory that records its writes, and can fail on demand. */
function fakeRepository(stored: unknown[] = []) {
  const writes: number[] = [];
  /** Writes and deletes, in the order they reached the database. */
  const log: string[] = [];
  let failures = 0;
  const repository: TableStateRepository = {
    loadAll: () => Promise.resolve(stored),
    upsert: (state) => {
      if (failures > 0) {
        failures -= 1;
        return Promise.reject(new Error("database down"));
      }
      writes.push(state.revision);
      log.push(`write ${state.revision}`);
      return Promise.resolve();
    },
    delete: (campaignId) => {
      log.push(`delete ${campaignId}`);
      return Promise.resolve();
    },
  };
  return { repository, writes, log, failNext: (count: number) => (failures = count) };
}

describe("PersistentTableStateStore", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("loads the stored tables, skipping invalid ones, and saves the defaults that are missing", async () => {
    const other = { ...demo, campaignId: "11111111-1111-4111-8111-111111111111", revision: 7 };
    const { repository, writes } = fakeRepository([other, { campaignId: "broken" }]);
    const store = new PersistentTableStateStore(repository, [demo]);
    await store.onModuleInit();
    expect(store.get(other.campaignId)?.revision).toBe(7);
    expect(store.get(demo.campaignId)).toEqual(demo);
    await store.flush();
    expect(writes).toEqual([demo.revision]);
  });

  it("keeps a stored table rather than the default", async () => {
    const { repository } = fakeRepository([at(42)]);
    const store = new PersistentTableStateStore(repository, [demo]);
    await store.onModuleInit();
    expect(store.get(demo.campaignId)?.revision).toBe(42);
  });

  it("answers from memory at once and writes a burst of changes as one write", async () => {
    vi.useFakeTimers();
    const { repository, writes } = fakeRepository([at(0)]);
    const store = new PersistentTableStateStore(repository, []);
    await store.onModuleInit();
    store.save(at(1));
    store.save(at(2));
    store.save(at(3));
    expect(store.get(demo.campaignId)?.revision).toBe(3);
    expect(writes).toEqual([]);
    await vi.advanceTimersByTimeAsync(250);
    expect(writes).toEqual([3]);
  });

  it("tries a failed write again, and flushes everything when the server stops", async () => {
    vi.useFakeTimers();
    const { repository, writes, failNext } = fakeRepository([at(0)]);
    const store = new PersistentTableStateStore(repository, []);
    await store.onModuleInit();
    failNext(1);
    store.save(at(1));
    await vi.advanceTimersByTimeAsync(250);
    expect(writes).toEqual([]);
    await vi.advanceTimersByTimeAsync(2100);
    expect(writes).toEqual([1]);
    store.save(at(2));
    await store.onModuleDestroy();
    expect(writes).toEqual([1, 2]);
  });

  it("deletes a deleted game's table without writing its pending changes", async () => {
    const { repository, log } = fakeRepository([at(0)]);
    const store = new PersistentTableStateStore(repository, []);
    await store.onModuleInit();
    store.save(at(1));
    await store.forget(demo.campaignId);
    await store.flush();
    expect(store.get(demo.campaignId)).toBeUndefined();
    expect(log).toEqual([`delete ${demo.campaignId}`]);
  });

  it("deletes the table after a write already under way, so that the write cannot bring it back", async () => {
    const { repository, log } = fakeRepository([at(0)]);
    const store = new PersistentTableStateStore(repository, []);
    await store.onModuleInit();
    store.save(at(1));
    const writing = store.flush();
    const forgetting = store.forget(demo.campaignId);
    await Promise.all([writing, forgetting]);
    expect(log).toEqual(["write 1", `delete ${demo.campaignId}`]);
  });
});

describe("DrizzleTableStateRepository", () => {
  let client: PGlite;
  let repository: DrizzleTableStateRepository;

  beforeAll(async () => {
    client = new PGlite();
    const db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder });
    repository = new DrizzleTableStateRepository(db as unknown as SrdDatabase);
  }, 60_000);

  afterAll(async () => {
    await client.close();
  });

  it("stores a table, updates it, and never goes back to an older revision", async () => {
    await repository.upsert(at(1));
    await repository.upsert({ ...at(5), chat: [] });
    await repository.upsert(at(3));
    const stored = await repository.loadAll();
    expect(stored).toHaveLength(1);
    expect((stored[0] as TableState).revision).toBe(5);
  });
});
