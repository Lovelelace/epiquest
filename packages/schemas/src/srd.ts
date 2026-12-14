import { z } from "zod";

/** SRD entities available through the API (`GET /srd/<entity>`). */
export const srdEntitySchema = z.enum([
  "species",
  "classes",
  "subclasses",
  "backgrounds",
  "spells",
  "items",
  "monsters",
  "conditions",
]);

/** Maximum page size of SRD lists. */
export const SRD_MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 20;
const slug = z.string().trim().min(1).max(100);

/** Common list parameters: search by name or text, and pagination. */
export const srdListQuerySchema = z.object({
  q: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(SRD_MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

const sizeSchema = z.enum(["tiny", "small", "medium", "large", "huge", "gargantuan"]);

/** Entity-specific filters, added to the common parameters. */
export const srdFilterSchemas = {
  species: z.object({}),
  classes: z.object({}),
  subclasses: z.object({ class: slug.optional() }),
  backgrounds: z.object({}),
  spells: z.object({
    level: z.coerce.number().int().min(0).max(9).optional(),
    school: slug.optional(),
    class: slug.optional(),
  }),
  items: z.object({
    kind: z.enum(["equipment", "magic_item"]).optional(),
    category: slug.optional(),
    rarity: z.string().trim().min(1).optional(),
  }),
  monsters: z.object({
    type: slug.optional(),
    size: sizeSchema.optional(),
    minChallengeRating: z.coerce.number().min(0).optional(),
    maxChallengeRating: z.coerce.number().min(0).optional(),
  }),
  conditions: z.object({}),
} satisfies Record<z.infer<typeof srdEntitySchema>, z.ZodObject>;

const entrySummary = z.object({ id: z.uuid(), slug: z.string(), name: z.string() });

/** Fields returned in lists, by entity. */
export const srdSummarySchemas = {
  species: entrySummary.extend({
    size: sizeSchema.nullable(),
    speed: z.number().int().nullable(),
  }),
  classes: entrySummary.extend({ hitDie: z.number().int() }),
  subclasses: entrySummary,
  backgrounds: entrySummary,
  spells: entrySummary.extend({
    level: z.number().int(),
    school: z.string(),
    isRitual: z.boolean(),
    requiresConcentration: z.boolean(),
  }),
  items: entrySummary.extend({
    kind: z.enum(["equipment", "magic_item"]),
    category: z.string(),
    rarity: z.string().nullable(),
  }),
  monsters: entrySummary.extend({
    size: sizeSchema,
    type: z.string(),
    challengeRating: z.number(),
    armorClass: z.number().int(),
    hitPoints: z.number().int(),
  }),
  conditions: entrySummary,
} satisfies Record<z.infer<typeof srdEntitySchema>, z.ZodObject>;

/** Detail of an entry: summary, rules text and full source data. */
export const srdDetailExtension = {
  description: z.string(),
  data: z.record(z.string(), z.unknown()),
};

/** Page of results. */
export function srdPageSchema<T extends z.ZodType>(item: T) {
  return z.object({
    items: z.array(item),
    page: z.number().int(),
    pageSize: z.number().int(),
    total: z.number().int(),
  });
}

/** SRD version imported into the database (`GET /srd/version`). */
export const srdVersionSchema = z.object({
  srdVersion: z.string(),
  sourceRepository: z.string(),
  sourceRef: z.string(),
  sourceCommit: z.string(),
  importedAt: z.iso.datetime({ offset: true }),
});

export type SrdEntity = z.infer<typeof srdEntitySchema>;
export type SrdListQuery = z.infer<typeof srdListQuerySchema>;
export type SrdFilters<E extends SrdEntity> = z.infer<(typeof srdFilterSchemas)[E]>;
export type SrdSummary<E extends SrdEntity> = z.infer<(typeof srdSummarySchemas)[E]>;
export type SrdDetail<E extends SrdEntity> = SrdSummary<E> & {
  description: string;
  data: Record<string, unknown>;
};
export interface SrdPage<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}
export type SrdVersion = z.infer<typeof srdVersionSchema>;
