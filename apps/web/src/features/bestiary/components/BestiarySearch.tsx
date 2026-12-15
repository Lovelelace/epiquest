"use client";

import Form from "next/form";
import Link from "next/link";
import { useEffect, useState } from "react";
import { searchSrd, type SrdPage } from "@/shared/lib/srd";
import {
  type BestiaryQuery,
  bestiaryApiParams,
  bestiaryUrl,
  capitalize,
  CHALLENGE_RATINGS,
  formatChallenge,
  MONSTER_SIZES,
  MONSTER_TYPES,
} from "../monsters";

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

const CHALLENGE_OPTIONS = CHALLENGE_RATINGS.map((rating) => ({
  value: String(rating),
  label: formatChallenge(rating),
}));

/** SRD monsters, searched by name or text and filtered by type, size and challenge rating. */
export function BestiarySearch({ query }: { query: BestiaryQuery }) {
  const [page, setPage] = useState<SrdPage<"monsters"> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = JSON.stringify(query);

  useEffect(() => {
    let isCurrent = true;
    setPage(null);
    setError(null);
    searchSrd("monsters", bestiaryApiParams(query))
      .then((loaded) => {
        if (isCurrent) setPage(loaded);
      })
      .catch(() => {
        if (isCurrent) setError("The search failed. Try again later.");
      });
    return () => {
      isCurrent = false;
    };
    // `key` stands for the query's content: the same values in a new object are not a change.
  }, [key]);

  const pageCount = page ? Math.max(1, Math.ceil(page.total / page.pageSize)) : 1;

  return (
    <div className="grid gap-8">
      <div role="search" aria-label="Bestiary">
        <Form action="/bestiary" className="grid gap-4 rounded border border-slate-300 p-4">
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
          <div className="grid gap-4 sm:grid-cols-4">
            <Select
              name="type"
              label="Type"
              value={query.type}
              options={MONSTER_TYPES.map((type) => ({ value: type, label: capitalize(type) }))}
            />
            <Select
              name="size"
              label="Size"
              value={query.size}
              options={MONSTER_SIZES.map((size) => ({ value: size, label: capitalize(size) }))}
            />
            <Select
              name="minChallengeRating"
              label="Challenge from"
              value={query.minChallengeRating}
              options={CHALLENGE_OPTIONS}
            />
            <Select
              name="maxChallengeRating"
              label="Challenge up to"
              value={query.maxChallengeRating}
              options={CHALLENGE_OPTIONS}
            />
          </div>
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

      <section aria-labelledby="bestiary-results-title" className="grid gap-3">
        <h2 id="bestiary-results-title" className="text-2xl font-bold">
          Monsters
        </h2>
        <p role="status">
          {error ??
            (page
              ? `${page.total} monster${page.total === 1 ? "" : "s"} found${
                  pageCount > 1 ? `, page ${page.page} of ${pageCount}` : ""
                }.`
              : "Searching…")}
        </p>
        {page && page.items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">Monsters found, with their main statistics</caption>
              <thead>
                <tr className="border-b-2 border-slate-400">
                  <th scope="col" className="py-2 pr-4">
                    Name
                  </th>
                  <th scope="col" className="py-2 pr-4">
                    Challenge
                  </th>
                  <th scope="col" className="py-2 pr-4">
                    Type
                  </th>
                  <th scope="col" className="py-2 pr-4">
                    Size
                  </th>
                  <th scope="col" className="py-2 pr-4">
                    Armor Class
                  </th>
                  <th scope="col" className="py-2">
                    Hit points
                  </th>
                </tr>
              </thead>
              <tbody>
                {page.items.map((monster) => (
                  <tr key={monster.slug} className="border-b border-slate-300">
                    <th scope="row" className="py-2 pr-4 font-normal">
                      <Link
                        href={`/bestiary/${monster.slug}`}
                        lang="en"
                        className="font-semibold text-blue-800 underline"
                      >
                        {monster.name}
                      </Link>
                    </th>
                    <td className="py-2 pr-4">{formatChallenge(monster.challengeRating)}</td>
                    <td className="py-2 pr-4">{capitalize(monster.type)}</td>
                    <td className="py-2 pr-4">{capitalize(monster.size)}</td>
                    <td className="py-2 pr-4">{monster.armorClass}</td>
                    <td className="py-2">{monster.hitPoints}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {page && pageCount > 1 && (
          <nav aria-label="Result pages" className="flex gap-4">
            {page.page > 1 && (
              <Link
                href={bestiaryUrl(query, { page: page.page - 1 })}
                className="text-blue-800 underline"
              >
                Previous page
              </Link>
            )}
            {page.page < pageCount && (
              <Link
                href={bestiaryUrl(query, { page: page.page + 1 })}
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
