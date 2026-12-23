import { PGlite } from "@electric-sql/pglite";
import { migrationsFolder, schema, type SrdDatabase } from "@epiquest/db";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDemoTableState } from "./demo-table.js";
import { DrizzleTableSnapshots } from "./table-snapshots.js";

describe("DrizzleTableSnapshots", () => {
  let client: PGlite;
  let snapshots: DrizzleTableSnapshots;
  const demo = createDemoTableState();
  const otherCampaign = "11111111-1111-4111-8111-111111111111";

  beforeAll(async () => {
    client = new PGlite();
    const db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder });
    snapshots = new DrizzleTableSnapshots(db as unknown as SrdDatabase);
  }, 60_000);

  afterAll(async () => {
    await client.close();
  });

  it("keeps save points per campaign, newest first, and gives their state back", async () => {
    const first = await snapshots.create("Session 1", demo);
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = await snapshots.create("Session 2", { ...demo, revision: 9 });
    await snapshots.create("Elsewhere", { ...demo, campaignId: otherCampaign });

    expect((await snapshots.list(demo.campaignId)).map((item) => item.id)).toEqual([second, first]);
    expect(await snapshots.count(demo.campaignId)).toBe(2);
    expect(await snapshots.stateOf(demo.campaignId, second)).toMatchObject({ revision: 9 });
    // A save point of another campaign cannot be read through this one.
    const [elsewhere] = await snapshots.list(otherCampaign);
    expect(await snapshots.stateOf(demo.campaignId, elsewhere!.id)).toBeNull();

    expect(await snapshots.remove(demo.campaignId, first)).toBe(true);
    expect(await snapshots.remove(demo.campaignId, first)).toBe(false);
  });

  it("tells whether a save point of the campaign shows a picture", async () => {
    const imageId = "22222222-2222-4222-8222-222222222222";
    const withPicture = { ...demo, map: { ...demo.map, backgroundImageId: imageId } };
    await snapshots.create("Mill", withPicture);
    expect(await snapshots.usesImage(demo.campaignId, imageId)).toBe(true);
    expect(await snapshots.usesImage(otherCampaign, imageId)).toBe(false);
    expect(await snapshots.usesImage(demo.campaignId, otherCampaign)).toBe(false);
  });
});
