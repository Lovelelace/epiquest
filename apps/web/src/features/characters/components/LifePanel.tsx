"use client";

import { COIN_NAMES, ENCUMBRANCE_LABELS, spellSlotCounts } from "@epiquest/character-guide";
import { COIN_VALUES_IN_COPPER, COINS, totalInCopper, type Coin } from "@epiquest/rules";
import type { Character, CharacterAction, CharacterHistoryEntry } from "@epiquest/schemas";
import { useEffect, useState, type FormEvent } from "react";
import { ApiError } from "@/shared/lib/http";
import { actOnCharacter, getHistory, searchItems, type SrdOption } from "../api";

interface LifePanelProps {
  character: Character;
  onChange: (character: Character) => void;
}

/** Character life: HP, rests, inventory, money and notes, saved and logged on the server. */
export function LifePanel({ character, onChange }: LifePanelProps) {
  const [status, setStatus] = useState("");
  const [history, setHistory] = useState<CharacterHistoryEntry[]>([]);
  const [amount, setAmount] = useState(1);
  const [hitDice, setHitDice] = useState(1);
  const [coin, setCoin] = useState<Coin>("gp");
  const [coinAmount, setCoinAmount] = useState(1);
  const [notes, setNotes] = useState(character.state.notes);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SrdOption[]>([]);
  const { state, statistics } = character;

  useEffect(() => {
    getHistory(character.id)
      .then(setHistory)
      .catch(() => setHistory([]));
  }, [character.id, character.updatedAt]);

  async function act(action: CharacterAction, success: string) {
    try {
      onChange(await actOnCharacter(character.id, action));
      setStatus(success);
    } catch (error) {
      setStatus(error instanceof ApiError ? error.message : "The action failed. Try again.");
    }
  }

  async function search(event: FormEvent) {
    event.preventDefault();
    if (!query.trim()) return;
    const items = await searchItems(query.trim()).catch(() => []);
    setResults(items);
    setStatus(items.length > 0 ? `${items.length} items found.` : "No items found.");
  }

  const slots = spellSlotCounts(character);
  const goldTotal = totalInCopper(state.money) / COIN_VALUES_IN_COPPER.gp;
  return (
    <section aria-labelledby="life-title" className="grid gap-6">
      <h2 id="life-title" className="text-2xl font-semibold">
        Character life
      </h2>
      <p role="status" aria-label="Action result" className="min-h-6 font-medium">
        {status}
      </p>

      <fieldset className="grid gap-2">
        <legend className="text-lg font-semibold">Hit points</legend>
        <p>
          {state.currentHitPoints} HP of {statistics.hitPointMaximum}, {state.temporaryHitPoints}{" "}
          temporary HP.
        </p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="grid">
            Amount
            <input
              type="number"
              min={0}
              value={amount}
              onChange={(event) => setAmount(Number(event.target.value))}
              className="w-24 rounded border border-slate-500 px-2 py-1"
            />
          </label>
          <button
            type="button"
            className="rounded border border-slate-500 px-3 py-1"
            onClick={() => void act({ type: "damage", amount }, `${amount} damage applied.`)}
          >
            Damage
          </button>
          <button
            type="button"
            className="rounded border border-slate-500 px-3 py-1"
            onClick={() => void act({ type: "heal", amount }, `${amount} HP restored.`)}
          >
            Heal
          </button>
          <button
            type="button"
            className="rounded border border-slate-500 px-3 py-1"
            onClick={() =>
              void act({ type: "temporary-hit-points", amount }, `${amount} temporary HP received.`)
            }
          >
            Temporary HP
          </button>
        </div>
      </fieldset>

      <fieldset className="grid gap-2">
        <legend className="text-lg font-semibold">Rests</legend>
        <p>
          Hit dice remaining: {state.hitDiceRemaining} of {statistics.hitDice.count} (d
          {statistics.hitDice.die}).
        </p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="grid">
            Hit dice to spend
            <input
              type="number"
              min={0}
              max={state.hitDiceRemaining}
              value={hitDice}
              onChange={(event) => setHitDice(Number(event.target.value))}
              className="w-24 rounded border border-slate-500 px-2 py-1"
            />
          </label>
          <button
            type="button"
            className="rounded border border-slate-500 px-3 py-1"
            onClick={() => void act({ type: "short-rest", hitDice }, "Short rest finished.")}
          >
            Short rest
          </button>
          <button
            type="button"
            className="rounded border border-slate-500 px-3 py-1"
            onClick={() => void act({ type: "long-rest" }, "Long rest finished.")}
          >
            Long rest
          </button>
        </div>
      </fieldset>

      {slots.length > 0 && (
        <fieldset className="grid gap-2">
          <legend className="text-lg font-semibold">Spell slots</legend>
          <ul className="grid gap-2">
            {slots.map(({ slot, label, total, left }) => (
              <li key={slot} className="flex flex-wrap items-center gap-2">
                <span>
                  {label}: {left} of {total} left
                </span>
                <button
                  type="button"
                  aria-label={`Use a slot: ${label}`}
                  disabled={left === 0}
                  className="rounded border border-slate-500 px-3 py-1 disabled:opacity-50"
                  onClick={() =>
                    void act({ type: "spell-slot", slot, change: "spend" }, `${label}: slot used.`)
                  }
                >
                  Use
                </button>
                <button
                  type="button"
                  aria-label={`Get a slot back: ${label}`}
                  disabled={left === total}
                  className="rounded border border-slate-500 px-3 py-1 disabled:opacity-50"
                  onClick={() =>
                    void act(
                      { type: "spell-slot", slot, change: "recover" },
                      `${label}: slot recovered.`,
                    )
                  }
                >
                  Get back
                </button>
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      <section aria-labelledby="inventory-title" className="grid gap-2">
        <h3 id="inventory-title" className="text-lg font-semibold">
          Inventory
        </h3>
        <p>
          Weight carried: {statistics.carrying.weight} lb of {statistics.carrying.capacity} lb (
          {ENCUMBRANCE_LABELS[statistics.carrying.encumbrance]}).
        </p>
        <table className="w-full text-left">
          <caption className="sr-only">Carried items</caption>
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Quantity</th>
              <th scope="col">Weight</th>
              <th scope="col">Equipped</th>
              <th scope="col">Remove</th>
            </tr>
          </thead>
          <tbody>
            {state.inventory.map((item) => (
              <tr key={item.slug} className="border-t border-slate-300">
                <th scope="row" lang="en">
                  {item.name}
                </th>
                <td>{item.quantity}</td>
                <td>{item.weight * item.quantity} lb</td>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Equip ${item.name}`}
                    checked={item.isEquipped}
                    onChange={() =>
                      void act(
                        { type: "equip-item", slug: item.slug, isEquipped: !item.isEquipped },
                        `${item.name} ${item.isEquipped ? "stowed" : "equipped"}.`,
                      )
                    }
                  />
                </td>
                <td>
                  <button
                    type="button"
                    className="rounded border border-slate-500 px-2"
                    onClick={() =>
                      void act(
                        { type: "remove-item", slug: item.slug, quantity: 1 },
                        `${item.name} removed.`,
                      )
                    }
                  >
                    Remove 1<span className="sr-only"> {item.name}</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <form
          onSubmit={(event) => void search(event)}
          className="flex flex-wrap items-end gap-2"
          role="search"
        >
          <label className="grid">
            Search for an item (SRD English name)
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="rounded border border-slate-500 px-2 py-1"
            />
          </label>
          <button type="submit" className="rounded border border-slate-500 px-3 py-1">
            Search
          </button>
        </form>
        {results.length > 0 && (
          <ul aria-label="Search results" className="grid gap-1">
            {results.map((item) => (
              <li key={item.slug} className="flex items-center gap-2">
                <span lang="en">{item.name}</span>
                <button
                  type="button"
                  aria-label={`Add ${item.name}`}
                  className="rounded border border-slate-500 px-2"
                  onClick={() =>
                    void act(
                      { type: "add-item", slug: item.slug, quantity: 1 },
                      `${item.name} added.`,
                    )
                  }
                >
                  Add
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <fieldset className="grid gap-2">
        <legend className="text-lg font-semibold">Money</legend>
        <p>
          {COINS.map((item) => `${state.money[item]} ${item}`).join(", ")} (that is {goldTotal} gp
          in total).
        </p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="grid">
            Amount
            <input
              type="number"
              min={1}
              value={coinAmount}
              onChange={(event) => setCoinAmount(Number(event.target.value))}
              className="w-24 rounded border border-slate-500 px-2 py-1"
            />
          </label>
          <label className="grid">
            Coin
            <select
              value={coin}
              // The menu options are exactly the coins from COINS.
              onChange={(event) => setCoin(event.target.value as Coin)}
              className="rounded border border-slate-500 px-2 py-1"
            >
              {COINS.map((item) => (
                <option key={item} value={item}>
                  {COIN_NAMES[item]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="rounded border border-slate-500 px-3 py-1"
            onClick={() =>
              void act({ type: "money", delta: { [coin]: coinAmount } }, "Money added.")
            }
          >
            Receive
          </button>
          <button
            type="button"
            className="rounded border border-slate-500 px-3 py-1"
            onClick={() =>
              void act({ type: "money", delta: { [coin]: -coinAmount } }, "Money spent.")
            }
          >
            Spend
          </button>
        </div>
      </fieldset>

      <div className="grid gap-2">
        <label htmlFor="character-notes" className="text-lg font-semibold">
          Notes
        </label>
        <textarea
          id="character-notes"
          value={notes}
          maxLength={10_000}
          rows={5}
          onChange={(event) => setNotes(event.target.value)}
          className="rounded border border-slate-500 px-2 py-1"
        />
        <div>
          <button
            type="button"
            className="rounded border border-slate-500 px-3 py-1"
            onClick={() => void act({ type: "notes", notes }, "Notes saved.")}
          >
            Save notes
          </button>
        </div>
      </div>

      <section aria-labelledby="history-title">
        <h3 id="history-title" className="text-lg font-semibold">
          History
        </h3>
        <ol className="list-disc pl-6">
          {history.map((entry) => (
            <li key={entry.id}>
              <time dateTime={entry.at}>{new Date(entry.at).toLocaleString("en-US")}</time>:{" "}
              {entry.summary}
            </li>
          ))}
        </ol>
      </section>
    </section>
  );
}
