import {
  srdDetailExtension,
  srdPageSchema,
  srdSummarySchemas,
  type SrdEntity,
} from "@epiquest/schemas";
import type { z } from "zod";
import { apiRequest } from "./http";

export type SrdSummary<E extends SrdEntity> = z.infer<(typeof srdSummarySchemas)[E]>;
export type SrdEntry<E extends SrdEntity> = SrdSummary<E> & {
  description: string;
  data: Record<string, unknown>;
};
export interface SrdPage<E extends SrdEntity> {
  items: SrdSummary<E>[];
  page: number;
  pageSize: number;
  total: number;
}

/** Searches an SRD entity: `q` searches names and text, other keys are the entity's filters. */
export async function searchSrd<E extends SrdEntity>(
  entity: E,
  params: Record<string, string | number | undefined>,
): Promise<SrdPage<E>> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const page = await apiRequest(
    srdPageSchema(srdSummarySchemas[entity]),
    `/srd/${entity}?${query.toString()}`,
  );
  return page as SrdPage<E>; // the schema is the one of `entity`
}

export async function getSrdEntry<E extends SrdEntity>(
  entity: E,
  slug: string,
): Promise<SrdEntry<E>> {
  const entry = await apiRequest(
    srdSummarySchemas[entity].extend(srdDetailExtension),
    `/srd/${entity}/${encodeURIComponent(slug)}`,
  );
  return entry as SrdEntry<E>; // the schema is the one of `entity`
}

/** Reads a string field of SRD source data, or null. */
export function text(data: Record<string, unknown>, key: string): string | null {
  const value = data[key];
  return typeof value === "string" && value !== "" ? value : null;
}

/** Reads a list of `{ name }` objects of SRD source data as names. */
export function names(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) =>
      typeof item === "object" && item !== null && "name" in item ? String(item.name) : null,
    )
    .filter((name): name is string => name !== null);
}

/** Reads a list of paragraphs (`desc`) of SRD source data. */
export function paragraphs(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string");
  return typeof value === "string" ? [value] : [];
}
