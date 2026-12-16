"use client";

import { abilityModifier } from "@epiquest/rules";
import {
  MAX_TOKENS_PER_ACTION,
  TABLE_EVENTS,
  type GridPosition,
  type NewToken,
  type TableState,
} from "@epiquest/schemas";
import { useId, useState, type FormEvent } from "react";
import { formatChallenge } from "@/features/bestiary";
import { useEncounters } from "@/features/encounters";
import { getSrdEntry, searchSrd, type SrdSummary } from "@/shared/lib/srd";
import { describePosition } from "../labels";
import { monsterAttacks, monsterSaves, monsterWalkSpeed } from "../monster-attacks";
import { freeCellsNear, numberedNames } from "../placement";
import type { SendAction } from "./GmControls";

const FIELD = "rounded border border-slate-500 px-2 py-1";
const BUTTON =
  "min-h-6 rounded border-2 border-slate-900 bg-white px-3 py-1 font-medium hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50";
const PRIMARY =
  "min-h-6 rounded border-2 border-slate-900 bg-slate-900 px-3 py-1 font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50";

type Monster = SrdSummary<"monsters">;

/**
 * The bestiary inside the table, like a virtual tabletop's compendium: the GM finds a monster and
 * places one or more tokens of it on the map, with its hit points, its initiative bonus and its
 * stat block. Tokens are hidden from players until the GM shows them (SEC-10).
 */
export function GmBestiaryPanel({
  state,
  send,
  placeAt,
  onPlaceAtChange,
}: {
  state: TableState;
  send: SendAction;
  /** Cell where the tokens go; the "Place" map tool sets it with a click. */
  placeAt: GridPosition;
  onPlaceAtChange: (cell: GridPosition) => void;
}) {
  const ids = useId();
  const [results, setResults] = useState<Monster[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [chosen, setChosen] = useState<Monster | null>(null);
  const [quantity, setQuantity] = useState("1");
  const [isVisible, setIsVisible] = useState(false);
  const [joinsCombat, setJoinsCombat] = useState(true);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const { encounters } = useEncounters();
  const [encounterId, setEncounterId] = useState("");

  async function onSearch(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    setSearching(true);
    try {
      const page = await searchSrd("monsters", { q: query, pageSize: 10 });
      setResults(page.items);
    } catch {
      setResults(null);
      setFeedback("The bestiary could not be reached. Try again.");
    } finally {
      setSearching(false);
    }
  }

  /** Places groups of monsters around the chosen cell, then adds them to the combat if asked. */
  async function placeGroups(groups: readonly { slug: string; count: number }[]): Promise<void> {
    const total = groups.reduce((sum, group) => sum + group.count, 0);
    if (total < 1 || total > MAX_TOKENS_PER_ACTION) {
      setFeedback(`Choose between 1 and ${MAX_TOKENS_PER_ACTION} creatures.`);
      return;
    }
    const cells = freeCellsNear(state, placeAt, total);
    if (cells.length < total) {
      setFeedback(`Only ${cells.length} free cells left on the map.`);
      return;
    }
    setBusy(true);
    try {
      const monsters = await Promise.all(
        groups.map((group) => getSrdEntry("monsters", group.slug)),
      );
      const names = state.tokens.map((token) => token.name);
      const tokens: NewToken[] = [];
      monsters.forEach((monster, groupIndex) => {
        const dexterity = typeof monster.data.dexterity === "number" ? monster.data.dexterity : 10;
        const hitPoints = Math.max(1, monster.hitPoints);
        const groupNames = numberedNames(monster.name, names, groups[groupIndex]!.count);
        names.push(...groupNames);
        for (const name of groupNames) {
          tokens.push({
            name,
            kind: "creature",
            position: cells[tokens.length]!,
            isVisibleToPlayers: isVisible,
            hitPoints: { current: hitPoints, maximum: hitPoints },
            gmNotes: `AC ${monster.armorClass}, challenge ${formatChallenge(monster.challengeRating)}.`,
            monster: monster.slug,
            initiativeBonus: Math.max(-10, Math.min(20, abilityModifier(dexterity))),
            characterId: null,
            armorClass: Math.max(0, Math.min(50, monster.armorClass)),
            attacks: monsterAttacks(monster.data),
            saves: monsterSaves(monster.data),
            conditions: [],
            conditionRounds: [],
            ownerId: null,
            speed: monsterWalkSpeed(monster.data),
          });
        }
      });
      const ack = await send(TABLE_EVENTS.addTokens, { campaignId: state.campaignId, tokens });
      if (!ack.ok) {
        setFeedback(`Refused: ${ack.error.message}`);
        return;
      }
      let message = `${tokens.map((token) => token.name).join(", ")} placed from ${describePosition(cells[0]!)}${isVisible ? "" : ", hidden from players"}.`;
      if (joinsCombat && ack.tokenIds !== undefined && ack.tokenIds.length > 0) {
        const joined = await send(TABLE_EVENTS.combat, {
          campaignId: state.campaignId,
          action: { type: "add", tokenIds: ack.tokenIds },
        });
        message += joined.ok
          ? " They join the combat."
          : ` They could not join the combat: ${joined.error.message}`;
      }
      setFeedback(message);
    } catch {
      setFeedback("The monsters could not be loaded from the bestiary. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function place(): void {
    if (chosen === null) return;
    const count = Number(quantity);
    if (!Number.isInteger(count)) {
      setFeedback(`Choose between 1 and ${MAX_TOKENS_PER_ACTION} creatures.`);
      return;
    }
    void placeGroups([{ slug: chosen.slug, count }]);
  }

  function placeEncounter(): void {
    const encounter = encounters.find((item) => item.id === encounterId) ?? encounters[0];
    if (encounter === undefined) return;
    void placeGroups(encounter.monsters);
  }

  function onCell(axis: "column" | "row", value: string): void {
    const limit = axis === "column" ? state.map.columns : state.map.rows;
    const number = Math.min(limit, Math.max(1, Math.trunc(Number(value)) || 1));
    onPlaceAtChange({ ...placeAt, [axis]: number - 1 });
  }

  return (
    <section aria-labelledby={`${ids}-title`} className="space-y-4">
      <h2 id={`${ids}-title`} className="text-lg font-semibold">
        Bestiary
      </h2>
      <p role="status" className="min-h-6 font-medium">
        {feedback}
      </p>

      <fieldset className="space-y-3 rounded border-2 border-slate-300 p-3">
        <legend className="px-1 font-semibold">Where and how</legend>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            Column
            <input
              type="number"
              min={1}
              max={state.map.columns}
              className={`${FIELD} w-20`}
              value={placeAt.column + 1}
              onChange={(event) => onCell("column", event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1">
            Row
            <input
              type="number"
              min={1}
              max={state.map.rows}
              className={`${FIELD} w-20`}
              value={placeAt.row + 1}
              onChange={(event) => onCell("row", event.target.value)}
            />
          </label>
        </div>
        <p className="text-sm text-slate-700">
          Or pick the &quot;Place&quot; map tool and click a cell. Several creatures fill the free
          cells around it.
        </p>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="h-6 w-6"
            checked={isVisible}
            onChange={(event) => setIsVisible(event.target.checked)}
          />
          Visible to players right away
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="h-6 w-6"
            checked={joinsCombat}
            onChange={(event) => setJoinsCombat(event.target.checked)}
          />
          Add to the combat
        </label>
      </fieldset>

      <section aria-labelledby={`${ids}-encounters`} className="space-y-2">
        <h3 id={`${ids}-encounters`} className="font-semibold">
          Prepared encounters
        </h3>
        {encounters.length === 0 ? (
          <p>
            None yet: prepare one on the{" "}
            <a href="/encounters" target="_blank" rel="noopener" className="underline">
              Encounters page (new tab)
            </a>
            .
          </p>
        ) : (
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1">
              Encounter
              <select
                className={FIELD}
                value={encounterId || encounters[0]!.id}
                onChange={(event) => setEncounterId(event.target.value)}
              >
                {encounters.map((encounter) => (
                  <option key={encounter.id} value={encounter.id}>
                    {encounter.name} (
                    {encounter.monsters
                      .map((monster) => `${monster.count} ${monster.name}`)
                      .join(", ") || "empty"}
                    )
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className={PRIMARY} disabled={busy} onClick={placeEncounter}>
              Place the encounter
            </button>
          </div>
        )}
      </section>

      <h3 className="font-semibold">One monster</h3>
      <form
        role="search"
        onSubmit={(event) => void onSearch(event)}
        className="flex flex-wrap items-end gap-2"
      >
        <label className="flex flex-col gap-1">
          Monster name
          <input name="q" type="search" className={FIELD} placeholder="goblin, wolf, dragon…" />
        </label>
        <button type="submit" className={BUTTON} disabled={searching}>
          {searching ? "Searching…" : "Search"}
        </button>
      </form>

      {results === null ? null : results.length === 0 ? (
        <p>No monster matches this search.</p>
      ) : (
        <ul aria-label="Monsters found" className="space-y-1">
          {results.map((monster) => (
            <li key={monster.slug} className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <span className="font-medium">{monster.name}</span>{" "}
                <span className="text-sm text-slate-700">
                  CR {formatChallenge(monster.challengeRating)}, {monster.hitPoints} HP, AC{" "}
                  {monster.armorClass}
                </span>
              </span>
              <button
                type="button"
                className={BUTTON}
                aria-pressed={chosen?.slug === monster.slug}
                onClick={() => {
                  setChosen(monster);
                  setFeedback(`${monster.name} chosen.`);
                }}
              >
                Choose <span className="sr-only">{monster.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {chosen === null ? null : (
        <fieldset className="space-y-3 rounded border-2 border-slate-300 p-3">
          <legend className="px-1 font-semibold">Place {chosen.name} on the map</legend>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1">
              How many
              <input
                type="number"
                min={1}
                max={MAX_TOKENS_PER_ACTION}
                className={`${FIELD} w-20`}
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
              />
            </label>
          </div>
          <button type="button" className={PRIMARY} disabled={busy} onClick={place}>
            {busy ? "Placing…" : `Place on the map`}
          </button>
        </fieldset>
      )}
    </section>
  );
}
