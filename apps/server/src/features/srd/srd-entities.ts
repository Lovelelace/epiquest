import { schema } from "@epiquest/db";
import type { SrdEntity, SrdFilters } from "@epiquest/schemas";
import { eq, gte, inArray, lte, type SQL } from "drizzle-orm";
import { QueryBuilder, type PgColumn, type PgTable } from "drizzle-orm/pg-core";

/** Columns shared by all SRD tables (see apps/db/README.md). */
export type SrdTable = PgTable & {
  id: PgColumn;
  slug: PgColumn;
  name: PgColumn;
  description: PgColumn;
  raw: PgColumn;
  search: PgColumn;
};

interface EntityConfig<E extends SrdEntity> {
  table: SrdTable;
  /** Columns returned in lists, in addition to `id`, `slug` and `name`. */
  summary: Record<string, PgColumn>;
  /** SQL conditions derived from the validated filters. */
  filters: (filters: SrdFilters<E>) => (SQL | undefined)[];
}

const {
  srdBackgrounds,
  srdClasses,
  srdConditions,
  srdItems,
  srdMonsters,
  srdSpecies,
  srdSpellClasses,
  srdSpells,
  srdSubclasses,
} = schema;

// Connection-less query builder: used for the filter subqueries.
const queryBuilder = new QueryBuilder();

/** Subquery: id of the class identified by its slug. */
function classIds(classSlug: string) {
  return queryBuilder
    .select({ id: srdClasses.id })
    .from(srdClasses)
    .where(eq(srdClasses.slug, classSlug));
}

/** Subquery: spells available to the class identified by its slug. */
function spellIdsForClass(classSlug: string) {
  return queryBuilder
    .select({ id: srdSpellClasses.spellId })
    .from(srdSpellClasses)
    .innerJoin(srdClasses, eq(srdSpellClasses.classId, srdClasses.id))
    .where(eq(srdClasses.slug, classSlug));
}

/** Configuration of each entity: table, list columns and filters. */
export const SRD_ENTITIES: { [E in SrdEntity]: EntityConfig<E> } = {
  species: {
    table: srdSpecies,
    summary: { size: srdSpecies.size, speed: srdSpecies.speed },
    filters: () => [],
  },
  classes: {
    table: srdClasses,
    summary: { hitDie: srdClasses.hitDie },
    filters: () => [],
  },
  subclasses: {
    table: srdSubclasses,
    summary: {},
    filters: (filters) => [
      filters.class ? inArray(srdSubclasses.classId, classIds(filters.class)) : undefined,
    ],
  },
  backgrounds: { table: srdBackgrounds, summary: {}, filters: () => [] },
  spells: {
    table: srdSpells,
    summary: {
      level: srdSpells.level,
      school: srdSpells.school,
      isRitual: srdSpells.isRitual,
      requiresConcentration: srdSpells.requiresConcentration,
    },
    filters: (filters) => [
      filters.level === undefined ? undefined : eq(srdSpells.level, filters.level),
      filters.school ? eq(srdSpells.school, filters.school) : undefined,
      filters.class ? inArray(srdSpells.id, spellIdsForClass(filters.class)) : undefined,
    ],
  },
  items: {
    table: srdItems,
    summary: { kind: srdItems.kind, category: srdItems.category, rarity: srdItems.rarity },
    filters: (filters) => [
      filters.kind ? eq(srdItems.kind, filters.kind) : undefined,
      filters.category ? eq(srdItems.category, filters.category) : undefined,
      filters.rarity ? eq(srdItems.rarity, filters.rarity.toLowerCase()) : undefined,
    ],
  },
  monsters: {
    table: srdMonsters,
    summary: {
      size: srdMonsters.size,
      type: srdMonsters.type,
      challengeRating: srdMonsters.challengeRating,
      armorClass: srdMonsters.armorClass,
      hitPoints: srdMonsters.hitPoints,
    },
    filters: (filters) => [
      filters.type ? eq(srdMonsters.type, filters.type) : undefined,
      filters.size ? eq(srdMonsters.size, filters.size) : undefined,
      filters.minChallengeRating === undefined
        ? undefined
        : gte(srdMonsters.challengeRating, filters.minChallengeRating),
      filters.maxChallengeRating === undefined
        ? undefined
        : lte(srdMonsters.challengeRating, filters.maxChallengeRating),
    ],
  },
  conditions: { table: srdConditions, summary: {}, filters: () => [] },
};
