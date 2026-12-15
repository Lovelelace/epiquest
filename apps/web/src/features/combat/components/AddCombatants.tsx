"use client";

import { type FormEvent, useState } from "react";
import { formatChallenge } from "@/features/bestiary";
import type { SrdSummary } from "@/shared/lib/srd";
import { findMonsters } from "../api";

const FIELD = "mt-1 block w-full rounded border border-slate-500 bg-white px-2 py-1";

interface AddCombatantsProps {
  onAddCharacter: (character: {
    name: string;
    initiativeBonus: number;
    armorClass: number | null;
    maxHitPoints: number;
  }) => void;
  onAddMonster: (slug: string, count: number) => Promise<void>;
}

/** Adds characters by hand and monsters from the bestiary. */
export function AddCombatants({ onAddCharacter, onAddMonster }: AddCombatantsProps) {
  const [monsters, setMonsters] = useState<SrdSummary<"monsters">[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [characterError, setCharacterError] = useState<string | null>(null);

  function addCharacter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const maxHitPoints = Number(data.get("hp"));
    if (!name || !Number.isInteger(maxHitPoints) || maxHitPoints < 1) {
      setCharacterError("Give a name and at least 1 hit point.");
      return;
    }
    const armorClass = String(data.get("ac") ?? "");
    onAddCharacter({
      name: name.slice(0, 80),
      initiativeBonus: Math.trunc(Number(data.get("bonus") ?? 0)) || 0,
      armorClass: armorClass === "" ? null : Math.trunc(Number(armorClass)),
      maxHitPoints,
    });
    setCharacterError(null);
    form.reset();
    form.querySelector<HTMLInputElement>("input[name=name]")?.focus();
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get("monster") ?? "").trim();
    if (!query) return;
    setSearchError(null);
    findMonsters(query)
      .then(setMonsters)
      .catch(() => setSearchError("The search failed. Try again."));
  }

  return (
    <section aria-labelledby="add-title" className="grid gap-4">
      <h2 id="add-title" className="text-2xl font-bold">
        Add combatants
      </h2>
      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={addCharacter}
          aria-labelledby="add-character-title"
          className="grid gap-3 rounded border border-slate-300 p-4"
          noValidate
        >
          <h3 id="add-character-title" className="text-lg font-semibold">
            A character
          </h3>
          <label className="block">
            <span className="font-medium">Name</span>
            <input name="name" required maxLength={80} autoComplete="off" className={FIELD} />
          </label>
          <div className="grid grid-cols-3 gap-3">
            <label className="block">
              <span className="font-medium">Initiative bonus</span>
              <input name="bonus" type="number" defaultValue={0} className={FIELD} />
            </label>
            <label className="block">
              <span className="font-medium">Hit points</span>
              <input name="hp" type="number" min={1} required className={FIELD} />
            </label>
            <label className="block">
              <span className="font-medium">Armor Class</span>
              <input name="ac" type="number" min={0} className={FIELD} />
            </label>
          </div>
          {characterError && (
            <p role="alert" className="text-red-800">
              {characterError}
            </p>
          )}
          <div>
            <button
              type="submit"
              className="rounded bg-blue-800 px-4 py-2 font-semibold text-white"
            >
              Add the character
            </button>
          </div>
        </form>

        <div className="grid content-start gap-3 rounded border border-slate-300 p-4">
          <h3 className="text-lg font-semibold">Monsters from the bestiary</h3>
          <form
            onSubmit={search}
            role="search"
            aria-label="Monsters"
            className="flex items-end gap-2"
          >
            <label className="block grow">
              <span className="font-medium">Monster name</span>
              <input name="monster" type="search" maxLength={100} className={FIELD} />
            </label>
            <button
              type="submit"
              className="rounded border border-blue-800 px-3 py-1 text-blue-800"
            >
              Find
            </button>
          </form>
          <p role="status" className="text-sm">
            {searchError ??
              (monsters === null
                ? ""
                : `${monsters.length} monster${monsters.length === 1 ? "" : "s"} found.`)}
          </p>
          {monsters && monsters.length > 0 && (
            <ul className="grid gap-2">
              {monsters.map((monster) => {
                const count = counts[monster.slug] ?? 1;
                const countId = `count-${monster.slug}`;
                return (
                  <li key={monster.slug} className="flex flex-wrap items-center gap-2">
                    <span lang="en" className="grow font-medium">
                      {monster.name}
                    </span>
                    <span className="text-sm text-slate-700">
                      CR {formatChallenge(monster.challengeRating)} · AC {monster.armorClass} · HP{" "}
                      {monster.hitPoints}
                    </span>
                    <label htmlFor={countId} className="sr-only">
                      How many {monster.name}
                    </label>
                    <select
                      id={countId}
                      value={count}
                      onChange={(event) =>
                        setCounts({ ...counts, [monster.slug]: Number(event.target.value) })
                      }
                      className="rounded border border-slate-500 px-1"
                    >
                      {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => (
                        <option key={value} value={value}>
                          {value}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => void onAddMonster(monster.slug, count)}
                      className="rounded bg-blue-800 px-3 py-1 text-white"
                    >
                      Add{" "}
                      <span className="sr-only">
                        {count} {monster.name}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
