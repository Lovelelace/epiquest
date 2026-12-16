"use client";

import {
  ENCOUNTER_DIFFICULTIES,
  encounterDifficulty,
  MAX_PARTY_LEVEL,
  MIN_PARTY_LEVEL,
  partyBudget,
  type EncounterDifficulty,
} from "@epiquest/rules";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { formatChallenge } from "@/features/bestiary";
import { getSrdEntry, searchSrd, type SrdSummary } from "@/shared/lib/srd";
import {
  addMonster,
  creatureCount,
  MAX_ENCOUNTER_CREATURES,
  MAX_PARTY_SIZE,
  newEncounter,
  setCount,
  totalXp,
  type Encounter,
} from "../encounters";
import { useEncounters } from "../use-encounters";

const FIELD = "rounded border border-slate-500 px-2 py-1";
const BUTTON =
  "min-h-6 rounded border-2 border-slate-900 bg-white px-3 py-1 font-medium hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50";

const DIFFICULTY_LABELS: Record<EncounterDifficulty | "above-high", string> = {
  low: "Low",
  moderate: "Moderate",
  high: "High",
  "above-high": "Above high",
};

const DIFFICULTY_NOTES: Record<EncounterDifficulty | "above-high", string> = {
  low: "A few tense moments; the characters should win without losing anyone.",
  moderate: "Without healing or rest, this fight can turn badly for weaker characters.",
  high: "Some characters may drop. A real threat.",
  "above-high": "Past the high budget: characters are likely to die. Use it on purpose only.",
};

/**
 * Encounter builder: the GM prepares groups of SRD monsters and sees how difficult each is for the
 * party (SRD 5.2 XP budgets). Encounters are kept in this browser and placed on the game table
 * from its "Bestiary" tab.
 */
export function EncounterBuilder() {
  const { encounters, isLoaded, save } = useEncounters();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [results, setResults] = useState<SrdSummary<"monsters">[] | null>(null);
  const [feedback, setFeedback] = useState("");
  const encounter = encounters.find((item) => item.id === selectedId) ?? encounters[0] ?? null;

  function update(next: Encounter): void {
    save(encounters.map((item) => (item.id === next.id ? next : item)));
  }

  function create(): void {
    const created = newEncounter(crypto.randomUUID(), encounters.length + 1);
    save([...encounters, created]);
    setSelectedId(created.id);
    setFeedback(`${created.name} created.`);
  }

  function remove(): void {
    if (encounter === null) return;
    save(encounters.filter((item) => item.id !== encounter.id));
    setSelectedId(null);
    setFeedback(`${encounter.name} deleted.`);
  }

  async function onSearch(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    try {
      setResults((await searchSrd("monsters", { q: query, pageSize: 10 })).items);
    } catch {
      setFeedback("The bestiary could not be reached. Try again.");
    }
  }

  async function add(summary: SrdSummary<"monsters">): Promise<void> {
    if (encounter === null) return;
    if (creatureCount(encounter) >= MAX_ENCOUNTER_CREATURES) {
      setFeedback(`An encounter holds at most ${MAX_ENCOUNTER_CREATURES} creatures.`);
      return;
    }
    try {
      const monster = await getSrdEntry("monsters", summary.slug);
      const xp = typeof monster.data.xp === "number" ? monster.data.xp : 0;
      update(
        addMonster(encounter, {
          slug: monster.slug,
          name: monster.name,
          challengeRating: monster.challengeRating,
          xp,
        }),
      );
      setFeedback(`${monster.name} added to ${encounter.name}.`);
    } catch {
      setFeedback("The monster could not be loaded. Try again.");
    }
  }

  if (!isLoaded) return <p>Loading your encounters…</p>;

  return (
    <div className="space-y-6">
      <p role="status" className="min-h-6 font-medium">
        {feedback}
      </p>

      <div className="flex flex-wrap items-end gap-3">
        {encounters.length === 0 ? (
          <p>No encounter prepared yet.</p>
        ) : (
          <label className="flex flex-col gap-1">
            Encounter
            <select
              className={FIELD}
              value={encounter?.id ?? ""}
              onChange={(event) => setSelectedId(event.target.value)}
            >
              {encounters.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <button type="button" className={BUTTON} onClick={create}>
          New encounter
        </button>
        {encounter === null ? null : (
          <button type="button" className={BUTTON} onClick={remove}>
            Delete this encounter
          </button>
        )}
      </div>

      {encounter === null ? null : (
        <EncounterEditor
          encounter={encounter}
          results={results}
          onChange={update}
          onSearch={(event) => void onSearch(event)}
          onAdd={(monster) => void add(monster)}
        />
      )}

      <p className="text-sm text-slate-700">
        Difficulty uses the XP budgets of the System Reference Document 5.2 by Wizards of the Coast,
        licensed under{" "}
        <a className="underline" href="https://creativecommons.org/licenses/by/4.0/legalcode">
          CC-BY-4.0
        </a>
        .
      </p>
    </div>
  );
}

function EncounterEditor({
  encounter,
  results,
  onChange,
  onSearch,
  onAdd,
}: {
  encounter: Encounter;
  results: SrdSummary<"monsters">[] | null;
  onChange: (encounter: Encounter) => void;
  onSearch: (event: FormEvent<HTMLFormElement>) => void;
  onAdd: (monster: SrdSummary<"monsters">) => void;
}) {
  const xp = totalXp(encounter);
  const budget = partyBudget(encounter.party);
  const difficulty =
    encounter.monsters.length === 0 ? null : encounterDifficulty(xp, encounter.party);

  function setParty(key: "size" | "level", value: string, min: number, max: number): void {
    const number = Math.min(max, Math.max(min, Math.trunc(Number(value)) || min));
    onChange({ ...encounter, party: { ...encounter.party, [key]: number } });
  }

  return (
    <>
      <section aria-labelledby="encounter-party-title" className="space-y-3">
        <h2 id="encounter-party-title" className="text-xl font-semibold">
          Encounter and party
        </h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            Encounter name
            <input
              className={FIELD}
              maxLength={120}
              value={encounter.name}
              onChange={(event) => onChange({ ...encounter, name: event.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1">
            Characters
            <input
              type="number"
              min={1}
              max={MAX_PARTY_SIZE}
              className={`${FIELD} w-24`}
              value={encounter.party.size}
              onChange={(event) => setParty("size", event.target.value, 1, MAX_PARTY_SIZE)}
            />
          </label>
          <label className="flex flex-col gap-1">
            Their level
            <input
              type="number"
              min={MIN_PARTY_LEVEL}
              max={MAX_PARTY_LEVEL}
              className={`${FIELD} w-24`}
              value={encounter.party.level}
              onChange={(event) =>
                setParty("level", event.target.value, MIN_PARTY_LEVEL, MAX_PARTY_LEVEL)
              }
            />
          </label>
        </div>
      </section>

      <section aria-labelledby="encounter-difficulty-title" className="space-y-2">
        <h2 id="encounter-difficulty-title" className="text-xl font-semibold">
          Difficulty
        </h2>
        <p className="text-lg">
          <span className="font-semibold">
            {difficulty === null ? "No monsters yet" : DIFFICULTY_LABELS[difficulty]}
          </span>
          {difficulty === null ? null : <> — {xp} XP</>}
        </p>
        {difficulty === null ? null : <p>{DIFFICULTY_NOTES[difficulty]}</p>}
        <dl className="grid max-w-sm grid-cols-2 gap-x-4">
          {ENCOUNTER_DIFFICULTIES.map((level) => (
            <div key={level} className="contents">
              <dt>{DIFFICULTY_LABELS[level]} budget</dt>
              <dd>{budget[level]} XP</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="encounter-monsters-title" className="space-y-3">
        <h2 id="encounter-monsters-title" className="text-xl font-semibold">
          Monsters ({creatureCount(encounter)} / {MAX_ENCOUNTER_CREATURES})
        </h2>
        {encounter.monsters.length === 0 ? (
          <p>Search the bestiary below and add monsters.</p>
        ) : (
          <table className="w-full max-w-3xl border-collapse text-left">
            <caption className="sr-only">Monsters of {encounter.name}</caption>
            <thead>
              <tr className="border-b border-slate-700">
                <th scope="col" className="py-1 pr-4">
                  Monster
                </th>
                <th scope="col" className="py-1 pr-4">
                  Challenge
                </th>
                <th scope="col" className="py-1 pr-4">
                  How many
                </th>
                <th scope="col" className="py-1">
                  XP
                </th>
              </tr>
            </thead>
            <tbody>
              {encounter.monsters.map((monster) => (
                <tr key={monster.slug} className="border-b border-slate-200">
                  <th scope="row" className="py-1 pr-4 font-medium">
                    {monster.name}
                  </th>
                  <td className="py-1 pr-4">
                    {formatChallenge(monster.challengeRating)} ({monster.xp} XP)
                  </td>
                  <td className="py-1 pr-4">
                    <input
                      type="number"
                      min={0}
                      max={MAX_ENCOUNTER_CREATURES}
                      aria-label={`How many ${monster.name} (0 removes it)`}
                      className={`${FIELD} w-20`}
                      value={monster.count}
                      onChange={(event) =>
                        onChange(setCount(encounter, monster.slug, Number(event.target.value)))
                      }
                    />
                  </td>
                  <td className="py-1">{monster.xp * monster.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <form role="search" onSubmit={onSearch} className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1">
            Monster name
            <input name="q" type="search" className={FIELD} placeholder="goblin, wolf, ogre…" />
          </label>
          <button type="submit" className={BUTTON}>
            Search
          </button>
        </form>
        {results === null ? null : results.length === 0 ? (
          <p>No monster matches this search.</p>
        ) : (
          <ul aria-label="Monsters found" className="space-y-1">
            {results.map((monster) => (
              <li key={monster.slug} className="flex flex-wrap items-center gap-3">
                <button type="button" className={BUTTON} onClick={() => onAdd(monster)}>
                  Add <span className="sr-only">{monster.name}</span>
                </button>
                <span>
                  <span className="font-medium">{monster.name}</span>, challenge{" "}
                  {formatChallenge(monster.challengeRating)}, {monster.hitPoints} HP
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p>
        To run it, open the{" "}
        <Link href="/games" className="underline">
          game table
        </Link>
        : its &quot;Bestiary&quot; tab places a prepared encounter on the map in one click.
      </p>
    </>
  );
}
