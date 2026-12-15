/** What the Rules page searches: spells, items or conditions of the SRD 5.1. */
export const RULE_TYPES = ["spells", "items", "conditions"] as const;
export type RuleType = (typeof RULE_TYPES)[number];

export const RULE_TYPE_NAMES: Record<RuleType, { plural: string; singular: string }> = {
  spells: { plural: "Spells", singular: "spell" },
  items: { plural: "Items", singular: "item" },
  conditions: { plural: "Conditions", singular: "condition" },
};

export const SPELL_SCHOOLS = [
  "abjuration",
  "conjuration",
  "divination",
  "enchantment",
  "evocation",
  "illusion",
  "necromancy",
  "transmutation",
] as const;

export const SPELL_CLASSES = [
  "bard",
  "cleric",
  "druid",
  "paladin",
  "ranger",
  "sorcerer",
  "warlock",
  "wizard",
] as const;

export const ITEM_CATEGORIES = [
  "adventuring-gear",
  "ammunition",
  "armor",
  "mounts-and-vehicles",
  "tools",
  "weapon",
  "wondrous-items",
] as const;

export interface RulesQuery {
  type: RuleType;
  q: string;
  level: string;
  school: string;
  class: string;
  kind: string;
  category: string;
  page: number;
}

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

function oneOf<T extends string>(value: string, allowed: readonly T[]): T | "" {
  return (allowed as readonly string[]).includes(value) ? (value as T) : "";
}

/** Reads the page's URL parameters; anything unknown is ignored. */
export function parseRulesQuery(params: RawParams): RulesQuery {
  const type = oneOf(first(params.type), RULE_TYPES) || "spells";
  const level = first(params.level);
  const page = Number(first(params.page));
  return {
    type,
    q: first(params.q).slice(0, 100),
    level: /^[0-9]$/.test(level) ? level : "",
    school: oneOf(first(params.school), SPELL_SCHOOLS),
    class: oneOf(first(params.class), SPELL_CLASSES),
    kind: oneOf(first(params.kind), ["equipment", "magic_item"] as const),
    category: oneOf(first(params.category), ITEM_CATEGORIES),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

/** API filters for the query, without the ones of other types. */
export function apiParams(query: RulesQuery): Record<string, string | number> {
  const params: Record<string, string | number> = { pageSize: 20, page: query.page };
  if (query.q) params.q = query.q;
  if (query.type === "spells") {
    if (query.level) params.level = query.level;
    if (query.school) params.school = query.school;
    if (query.class) params.class = query.class;
  }
  if (query.type === "items") {
    if (query.kind) params.kind = query.kind;
    if (query.category) params.category = query.category;
  }
  return params;
}

/** URL of the Rules page for a query (empty values left out). */
export function rulesUrl(query: RulesQuery, changes: Partial<RulesQuery> = {}): string {
  const next = { ...query, ...changes };
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(next)) {
    if (value === "" || (key === "page" && value === 1)) continue;
    params.set(key, String(value));
  }
  return `/rules?${params.toString()}`;
}

export function humanize(slug: string): string {
  const words = slug.replace(/[-_]/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function spellLevel(level: number): string {
  return level === 0 ? "Cantrip" : `Level ${level}`;
}
