import { sql, type SQL } from "drizzle-orm";
import { customType, jsonb, pgEnum, text, uuid } from "drizzle-orm/pg-core";

/** PostgreSQL `tsvector` type, used for full-text search. */
const tsvector = customType<{ data: string }>({
  dataType: () => "tsvector",
});

/** SRD creature sizes, shared by species and monsters. */
export const srdSize = pgEnum("srd_size", [
  "tiny",
  "small",
  "medium",
  "large",
  "huge",
  "gargantuan",
]);

/**
 * Columns shared by every SRD entity.
 *
 * - `slug`: stable identifier of the entry in the source ("acid-arrow"). It is the natural key
 *   of the import, which can therefore be replayed without duplicates (DATA-14).
 * - `raw`: the full source entry, kept so that nothing without a column is lost.
 * - `search`: search vector computed by PostgreSQL from the name and the description.
 *
 * A function rather than an object: each table gets its own column instances.
 * The return type is inferred, because Drizzle column types are too verbose to write out.
 */
export function srdColumns() {
  return {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    raw: jsonb("raw").notNull(),
    search: tsvector("search")
      .notNull()
      .generatedAlwaysAs(
        (): SQL =>
          sql`setweight(to_tsvector('english', name), 'A') || setweight(to_tsvector('english', description), 'B')`,
      ),
  };
}
