"use client";

import Form from "next/form";
import Link from "next/link";
import { useEffect, useState } from "react";
import { searchSrd, type SrdPage, type SrdSummary } from "@/shared/lib/srd";
import {
  apiParams,
  humanize,
  ITEM_CATEGORIES,
  RULE_TYPE_NAMES,
  RULE_TYPES,
  type RulesQuery,
  type RuleType,
  rulesUrl,
  SPELL_CLASSES,
  SPELL_SCHOOLS,
  spellLevel,
} from "../search-params";

const FIELD = "mt-1 block w-full rounded border border-slate-500 bg-white px-2 py-1";

function Select({
  name,
  label,
  value,
  options,
}: {
  name: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="block">
      <span className="font-medium">{label}</span>
      <select name={name} defaultValue={value} className={FIELD}>
        <option value="">Any</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function summaryText(type: RuleType, entry: SrdSummary<"spells" | "items" | "conditions">): string {
  if (type === "spells" && "level" in entry) {
    return [
      spellLevel(entry.level),
      humanize(entry.school),
      entry.requiresConcentration ? "concentration" : null,
      entry.isRitual ? "ritual" : null,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  if (type === "items" && "kind" in entry) {
    const magic =
      entry.kind === "magic_item" ? `magic item${entry.rarity ? `, ${entry.rarity}` : ""}` : null;
    return [humanize(entry.category), magic].filter(Boolean).join(" · ");
  }
  return "";
}

/** SRD lookup: spells, items and conditions, searched by name or text, with filters. */
export function RulesSearch({ query }: { query: RulesQuery }) {
  const [type, setType] = useState<RuleType>(query.type);
  const [page, setPage] = useState<SrdPage<"spells" | "items" | "conditions"> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = JSON.stringify(query);

  useEffect(() => {
    let isCurrent = true;
    setPage(null);
    setError(null);
    searchSrd(query.type, apiParams(query))
      .then((loaded) => {
        if (isCurrent) setPage(loaded);
      })
      .catch(() => {
        if (isCurrent) setError("The search failed. Try again later.");
      });
    return () => {
      isCurrent = false;
    };
    // `key` stands for the query's content: a new object with the same values is not a change.
  }, [key]);

  const names = RULE_TYPE_NAMES[query.type];
  const pageCount = page ? Math.max(1, Math.ceil(page.total / page.pageSize)) : 1;

  return (
    <div className="grid gap-8">
      <div role="search" aria-label="Rules">
        <Form action="/rules" className="grid gap-4 rounded border border-slate-300 p-4">
          <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
            <label className="block">
              <span className="font-medium">Look up</span>
              <select
                name="type"
                value={type}
                onChange={(event) => setType(event.target.value as RuleType)}
                className={FIELD}
              >
                {RULE_TYPES.map((item) => (
                  <option key={item} value={item}>
                    {RULE_TYPE_NAMES[item].plural}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="font-medium">Search by name or text</span>
              <input
                type="search"
                name="q"
                defaultValue={query.q}
                maxLength={100}
                className={FIELD}
              />
            </label>
          </div>
          {type === "spells" && (
            <div className="grid gap-4 sm:grid-cols-3">
              <Select
                name="level"
                label="Level"
                value={query.level}
                options={Array.from({ length: 10 }, (_, level) => ({
                  value: String(level),
                  label: spellLevel(level),
                }))}
              />
              <Select
                name="school"
                label="School"
                value={query.school}
                options={SPELL_SCHOOLS.map((school) => ({
                  value: school,
                  label: humanize(school),
                }))}
              />
              <Select
                name="class"
                label="Class"
                value={query.class}
                options={SPELL_CLASSES.map((item) => ({ value: item, label: humanize(item) }))}
              />
            </div>
          )}
          {type === "items" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                name="kind"
                label="Kind"
                value={query.kind}
                options={[
                  { value: "equipment", label: "Equipment" },
                  { value: "magic_item", label: "Magic item" },
                ]}
              />
              <Select
                name="category"
                label="Category"
                value={query.category}
                options={ITEM_CATEGORIES.map((item) => ({ value: item, label: humanize(item) }))}
              />
            </div>
          )}
          <div>
            <button
              type="submit"
              className="rounded bg-blue-800 px-4 py-2 font-semibold text-white"
            >
              Search
            </button>
          </div>
        </Form>
      </div>

      <section aria-labelledby="rules-results-title" className="grid gap-3">
        <h2 id="rules-results-title" className="text-2xl font-bold">
          {names.plural}
        </h2>
        <p role="status">
          {error ??
            (page
              ? `${page.total} ${names.singular}${page.total === 1 ? "" : "s"} found${
                  pageCount > 1 ? `, page ${page.page} of ${pageCount}` : ""
                }.`
              : "Searching…")}
        </p>
        {page && page.items.length > 0 && (
          <ul className="divide-y divide-slate-300 border-y border-slate-300">
            {page.items.map((entry) => {
              const summary = summaryText(query.type, entry);
              return (
                <li key={entry.slug} className="py-2">
                  <Link
                    href={`/rules/${query.type}/${entry.slug}`}
                    lang="en"
                    className="font-semibold text-blue-800 underline"
                  >
                    {entry.name}
                  </Link>
                  {summary && <span className="block text-sm text-slate-700">{summary}</span>}
                </li>
              );
            })}
          </ul>
        )}
        {page && pageCount > 1 && (
          <nav aria-label="Result pages" className="flex gap-4">
            {page.page > 1 && (
              <Link
                href={rulesUrl(query, { page: page.page - 1 })}
                className="text-blue-800 underline"
              >
                Previous page
              </Link>
            )}
            {page.page < pageCount && (
              <Link
                href={rulesUrl(query, { page: page.page + 1 })}
                className="text-blue-800 underline"
              >
                Next page
              </Link>
            )}
          </nav>
        )}
      </section>
    </div>
  );
}
