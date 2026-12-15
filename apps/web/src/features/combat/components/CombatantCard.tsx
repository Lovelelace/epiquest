"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StatBlock } from "@/features/bestiary";
import { getSrdEntry, type SrdEntry } from "@/shared/lib/srd";
import { type CombatAction, type Combatant, CONDITIONS, isDefeated } from "../tracker";

interface CombatantCardProps {
  combatant: Combatant;
  isCurrent: boolean;
  dispatch: (action: CombatAction) => void;
}

function MonsterStats({ slug }: { slug: string }) {
  const [monster, setMonster] = useState<SrdEntry<"monsters"> | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    getSrdEntry("monsters", slug)
      .then(setMonster)
      .catch(() => setError(true));
  }, [slug]);
  if (error) return <p role="alert">The stat block could not be loaded.</p>;
  return monster ? <StatBlock monster={monster} headingLevel={4} /> : <p>Loading…</p>;
}

/** One combatant: initiative, defenses, hit points, conditions and, for a monster, its stats. */
export function CombatantCard({ combatant, isCurrent, dispatch }: CombatantCardProps) {
  const [amount, setAmount] = useState("");
  const [showStats, setShowStats] = useState(false);
  const titleId = `combatant-${combatant.id}`;
  const amountId = `amount-${combatant.id}`;
  const initiativeId = `initiative-${combatant.id}`;
  const defeated = isDefeated(combatant);
  const value = Number(amount);
  const isValid = amount !== "" && Number.isInteger(value) && value > 0;
  const state = defeated
    ? "Defeated"
    : combatant.hitPoints === 0
      ? "Down: death saving throws"
      : null;

  function apply(type: "damage" | "heal" | "set-temp") {
    if (!isValid) return;
    dispatch({ type, id: combatant.id, amount: value });
    setAmount("");
  }

  return (
    <article
      aria-labelledby={titleId}
      aria-current={isCurrent ? "true" : undefined}
      className={`grid gap-3 rounded border-2 p-4 ${
        isCurrent
          ? "border-amber-600 bg-amber-50"
          : defeated
            ? "border-slate-300 bg-slate-100 text-slate-700"
            : "border-slate-300 bg-white"
      }`}
    >
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id={titleId} className="text-lg font-semibold">
          {isCurrent && <span aria-hidden="true">▶ </span>}
          {combatant.name}
          {isCurrent && <span className="sr-only">, current turn</span>}
        </h3>
        <p className="text-sm">
          {combatant.kind === "monster" ? "Monster" : "Character"}
          {combatant.armorClass !== null && ` · AC ${combatant.armorClass}`}
        </p>
      </header>

      <div className="flex flex-wrap items-end gap-4">
        <label htmlFor={initiativeId} className="grid">
          <span className="text-sm font-medium">Initiative</span>
          <input
            id={initiativeId}
            type="number"
            value={combatant.initiative ?? ""}
            onChange={(event) =>
              dispatch({
                type: "set-initiative",
                id: combatant.id,
                initiative:
                  event.target.value === "" ? null : Math.trunc(Number(event.target.value)),
                detail: null,
              })
            }
            className="w-20 rounded border border-slate-500 px-2 py-1"
          />
        </label>
        <p>
          <span className="block text-sm font-medium">Hit points</span>
          <span className="text-lg font-semibold">
            {combatant.hitPoints} / {combatant.maxHitPoints}
          </span>
          {combatant.tempHitPoints > 0 && <span> + {combatant.tempHitPoints} temporary</span>}
        </p>
        {state && <p className="font-semibold text-red-800">{state}</p>}
      </div>
      {combatant.initiativeDetail && (
        <p className="text-sm text-slate-700">Initiative roll: {combatant.initiativeDetail}</p>
      )}

      <div className="flex flex-wrap items-end gap-2">
        <label htmlFor={amountId} className="grid">
          <span className="text-sm font-medium">Amount</span>
          <input
            id={amountId}
            type="number"
            min={1}
            inputMode="numeric"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") apply("damage");
            }}
            className="w-24 rounded border border-slate-500 px-2 py-1"
          />
        </label>
        <button
          type="button"
          disabled={!isValid}
          onClick={() => apply("damage")}
          className="rounded bg-red-800 px-3 py-1 text-white disabled:bg-slate-400"
        >
          Damage <span className="sr-only">{combatant.name}</span>
        </button>
        <button
          type="button"
          disabled={!isValid}
          onClick={() => apply("heal")}
          className="rounded bg-green-800 px-3 py-1 text-white disabled:bg-slate-400"
        >
          Heal <span className="sr-only">{combatant.name}</span>
        </button>
        <button
          type="button"
          disabled={!isValid}
          onClick={() => apply("set-temp")}
          className="rounded border border-slate-600 px-3 py-1 disabled:opacity-50"
        >
          Temporary HP <span className="sr-only">for {combatant.name}</span>
        </button>
      </div>

      <details>
        <summary className="cursor-pointer font-medium">
          Conditions
          {combatant.conditions.length > 0 ? `: ${combatant.conditions.join(", ")}` : " (none)"}
        </summary>
        <fieldset className="mt-2">
          <legend className="sr-only">Conditions of {combatant.name}</legend>
          <ul className="grid gap-1 sm:grid-cols-3">
            {CONDITIONS.map((condition) => (
              <li key={condition}>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={combatant.conditions.includes(condition)}
                    onChange={() =>
                      dispatch({ type: "toggle-condition", id: combatant.id, condition })
                    }
                  />
                  {condition}
                </label>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-sm">
            <Link href="/rules?type=conditions" className="text-blue-800 underline">
              What the conditions do
            </Link>
          </p>
        </fieldset>
      </details>

      <div className="flex flex-wrap gap-3">
        {combatant.monster && (
          <button
            type="button"
            aria-expanded={showStats}
            onClick={() => setShowStats((shown) => !shown)}
            className="text-blue-800 underline"
          >
            {showStats ? "Hide" : "Show"} the stat block{" "}
            <span className="sr-only">of {combatant.name}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => dispatch({ type: "remove", id: combatant.id })}
          className="text-red-800 underline"
        >
          Remove <span className="sr-only">{combatant.name}</span>
        </button>
      </div>
      {showStats && combatant.monster && <MonsterStats slug={combatant.monster} />}
    </article>
  );
}
