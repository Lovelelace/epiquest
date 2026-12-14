import { getImportedSrdVersion, type DatabaseConnection, type SrdDatabase } from "@epiquest/db";
import {
  srdDetailExtension,
  srdPageSchema,
  srdSummarySchemas,
  srdVersionSchema,
  type SrdDetail,
  type SrdEntity,
  type SrdFilters,
  type SrdListQuery,
  type SrdPage,
  type SrdSummary,
  type SrdVersion,
} from "@epiquest/schemas";
import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { and, asc, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { DATABASE } from "../../shared/database/database.module.js";
import { SRD_ENTITIES } from "./srd-entities.js";

/** Injection token for the database used to browse the SRD (replaced in tests). */
export const SRD_DATABASE = Symbol("SRD_DATABASE");

export const srdDatabaseProvider = {
  provide: SRD_DATABASE,
  inject: [DATABASE],
  useFactory: (connection: DatabaseConnection): SrdDatabase => connection.db,
};

/** Escapes LIKE special characters for a prefix search. */
function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (character) => `\\${character}`);
}

@Injectable()
export class SrdService {
  constructor(@Inject(SRD_DATABASE) private readonly db: SrdDatabase) {}

  /** Paginated, filtered list, optionally sorted by search relevance. */
  async list<E extends SrdEntity>(
    entity: E,
    query: SrdListQuery,
    filters: SrdFilters<E>,
  ): Promise<SrdPage<SrdSummary<E>>> {
    const config = SRD_ENTITIES[entity];
    const { table } = config;
    const textQuery = query.q ? sql`websearch_to_tsquery('english', ${query.q})` : undefined;
    const where = and(
      textQuery
        ? or(
            sql`${table.search} @@ ${textQuery}`,
            ilike(table.name, `${escapeLike(query.q ?? "")}%`),
          )
        : undefined,
      ...config.filters(filters),
    );
    const order: SQL[] = textQuery
      ? [desc(sql`ts_rank(${table.search}, ${textQuery})`), asc(table.name)]
      : [asc(table.name)];

    const [rows, [totals]] = await Promise.all([
      this.db
        .select({ id: table.id, slug: table.slug, name: table.name, ...config.summary })
        .from(table)
        .where(where)
        .orderBy(...order)
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
      this.db.select({ total: count() }).from(table).where(where),
    ]);

    // The response is validated by the shared contract before being sent (DATA-05).
    const page = srdPageSchema(srdSummarySchemas[entity]).parse({
      items: rows,
      page: query.page,
      pageSize: query.pageSize,
      total: totals?.total ?? 0,
    });
    // zod returns the type of the entity union: narrow it to the requested entity.
    return page as SrdPage<SrdSummary<E>>;
  }

  /** Details of an entry by its slug. */
  async get<E extends SrdEntity>(entity: E, slug: string): Promise<SrdDetail<E>> {
    const { table, summary } = SRD_ENTITIES[entity];
    const [row] = await this.db
      .select({
        id: table.id,
        slug: table.slug,
        name: table.name,
        ...summary,
        description: table.description,
        data: table.raw,
      })
      .from(table)
      .where(eq(table.slug, slug))
      .limit(1);
    if (!row) {
      throw new NotFoundException({
        code: "SRD_ENTRY_NOT_FOUND",
        message: `No entry "${slug}" in ${entity}.`,
      });
    }
    // Same type narrowing as for lists.
    return srdSummarySchemas[entity].extend(srdDetailExtension).parse(row) as SrdDetail<E>;
  }

  /**
   * All entries of an entity with their full data, without pagination. Reserved for other
   * server features (creation wizard) that need the raw data.
   */
  async listDetails<E extends SrdEntity>(
    entity: E,
    filters: SrdFilters<E>,
  ): Promise<{ slug: string; name: string; data: Record<string, unknown> }[]> {
    const config = SRD_ENTITIES[entity];
    const { table } = config;
    const rows = await this.db
      .select({ slug: table.slug, name: table.name, data: table.raw })
      .from(table)
      .where(and(...config.filters(filters)))
      .orderBy(asc(table.name));
    // `raw` is the source entry validated at import: a JSON object.
    return rows as { slug: string; name: string; data: Record<string, unknown> }[];
  }

  /** Imported SRD version, or 404 if the import has never been run. */
  async version(): Promise<SrdVersion> {
    const imported = await getImportedSrdVersion(this.db);
    if (!imported) {
      throw new NotFoundException({
        code: "SRD_NOT_IMPORTED",
        message: "The SRD has not been imported into the database yet.",
      });
    }
    return srdVersionSchema.parse({ ...imported, importedAt: imported.importedAt.toISOString() });
  }
}
