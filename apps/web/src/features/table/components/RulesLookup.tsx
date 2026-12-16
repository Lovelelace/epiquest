"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  RULE_TYPE_NAMES,
  RULE_TYPES,
  RuleDetails,
  type RuleEntryData,
  type RuleType,
} from "@/features/rules";
import { getSrdEntry, searchSrd } from "@/shared/lib/srd";

const FIELD = "rounded border border-slate-500 px-2 py-1";
const BUTTON =
  "min-h-6 rounded border-2 border-slate-900 bg-white px-3 py-1 font-medium hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50";

interface Result {
  slug: string;
  name: string;
}

/**
 * The SRD rules inside the table, like a virtual tabletop's compendium: spells, items and
 * conditions, read without leaving the game. Opening an entry moves the focus to its title;
 * "Back to the results" brings it back to the entry's button.
 */
export function RulesLookup() {
  const ids = useId();
  const [type, setType] = useState<RuleType>("spells");
  const [results, setResults] = useState<{ type: RuleType; items: Result[] } | null>(null);
  const [entry, setEntry] = useState<{ type: RuleType; data: RuleEntryData } | null>(null);
  const [status, setStatus] = useState("");
  const [searching, setSearching] = useState(false);
  const entryRef = useRef<HTMLDivElement>(null);
  const lastOpened = useRef<string | null>(null);
  const resultButtons = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    if (entry !== null) {
      entryRef.current?.querySelector<HTMLElement>("h3")?.focus();
    } else if (lastOpened.current !== null) {
      resultButtons.current.get(lastOpened.current)?.focus();
    }
  }, [entry]);

  async function onSearch(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    setSearching(true);
    setEntry(null);
    lastOpened.current = null;
    try {
      const page = await searchSrd(type, { q: query, pageSize: 15 });
      setResults({ type, items: page.items });
      setStatus(
        page.total === 0
          ? "Nothing found."
          : `${page.total} ${RULE_TYPE_NAMES[type].plural.toLowerCase()} found${page.total > page.items.length ? `, the first ${page.items.length} shown` : ""}.`,
      );
    } catch {
      setStatus("The rules could not be reached. Try again.");
    } finally {
      setSearching(false);
    }
  }

  async function open(result: Result, of: RuleType): Promise<void> {
    lastOpened.current = result.slug;
    setStatus(`Opening ${result.name}…`);
    try {
      setEntry({ type: of, data: (await getSrdEntry(of, result.slug)) as RuleEntryData });
      setStatus("");
    } catch {
      setStatus(`${result.name} could not be loaded. Try again.`);
    }
  }

  return (
    <section aria-labelledby={`${ids}-title`} className="space-y-4">
      <h2 id={`${ids}-title`} className="text-lg font-semibold">
        Rules
      </h2>
      <form
        role="search"
        aria-label="Search the rules"
        onSubmit={(event) => void onSearch(event)}
        className="flex flex-wrap items-end gap-2"
      >
        <label className="flex flex-col gap-1">
          Look in
          <select
            className={FIELD}
            value={type}
            onChange={(event) => setType(event.target.value as RuleType)}
          >
            {RULE_TYPES.map((value) => (
              <option key={value} value={value}>
                {RULE_TYPE_NAMES[value].plural}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Name or text
          <input name="q" type="search" className={FIELD} placeholder="fireball, prone, rope…" />
        </label>
        <button type="submit" className={BUTTON} disabled={searching}>
          {searching ? "Searching…" : "Search"}
        </button>
      </form>
      <p role="status" className="min-h-6 font-medium">
        {status}
      </p>

      {entry !== null ? (
        <div ref={entryRef} className="space-y-3">
          <button type="button" className={BUTTON} onClick={() => setEntry(null)}>
            Back to the results
          </button>
          <RuleDetails type={entry.type} entry={entry.data} headingLevel={3} />
        </div>
      ) : results === null || results.items.length === 0 ? null : (
        <ul aria-label="Results" className="space-y-1">
          {results.items.map((result) => (
            <li key={result.slug}>
              <button
                type="button"
                ref={(element) => {
                  if (element === null) resultButtons.current.delete(result.slug);
                  else resultButtons.current.set(result.slug, element);
                }}
                className="text-left text-blue-800 underline"
                onClick={() => void open(result, results.type)}
              >
                {result.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
