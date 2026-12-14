import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, describe, expect, it } from "vitest";
import { migrationsFolder } from "./paths.js";

// Embedded PostgreSQL (PGlite): migrations are tested without a database server.
describe("migrations", () => {
  const client = new PGlite();
  const db = drizzle(client);

  afterAll(async () => {
    await client.close();
  });

  it("apply to an empty database", async () => {
    await migrate(db, { migrationsFolder });
    const result = await client.query<{ count: number }>(
      "select count(*)::int as count from drizzle.__drizzle_migrations",
    );
    expect(result.rows[0]?.count).toBeGreaterThan(0);
  });

  it("can be replayed without error", async () => {
    await expect(migrate(db, { migrationsFolder })).resolves.not.toThrow();
  });
});
