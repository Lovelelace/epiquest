"use client";

import type { DiceRoll, DiceRollsPage } from "@epiquest/schemas";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { DiceHistoryQuery } from "../api";
import { paletteSetupFor, type PaletteSetup } from "../history";
import { RollResult } from "./RollResult";

/** Rolls loaded per page. */
export const HISTORY_PAGE_SIZE = 20;

export interface DiceHistoryProps {
  /** Loads a page of history (`getDiceRolls` on the `/dice` page). */
  load: (query: DiceHistoryQuery) => Promise<DiceRollsPage>;
  /** Last roll made here: it is added to the top of the list. */
  latest: DiceRoll | null;
  /** Puts a roll back into the palette. */
  onReroll: (setup: PaletteSetup) => void;
  onClose: () => void;
}

type Status = "loading" | "ready" | "more" | "error";

const time = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit" });
const day = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short" });

/** Time of the roll, preceded by the day if it is not today. */
function when(rolledAt: string): string {
  const date = new Date(rolledAt);
  const today = new Date().toDateString() === date.toDateString();
  return today ? time.format(date) : `${day.format(date)}, ${time.format(date)}`;
}

/**
 * Roll history drawer, laid over the dice tray. It loads the first page when it opens, then the
 * next ones with "Show more". Clicking a roll shows its details and offers to roll it again.
 * Escape closes the drawer; the view that opens it returns focus to its button.
 */
export function DiceHistory({ load, latest, onReroll, onClose }: DiceHistoryProps) {
  const id = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [rolls, setRolls] = useState<DiceRoll[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [open, setOpen] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // The latest load function received, without reloading when the view passes a new one.
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  // Focus moves into the drawer when it opens.
  useEffect(() => titleRef.current?.focus(), []);

  // First page, on open and on each "Try again".
  useEffect(() => {
    let current = true;
    setStatus("loading");
    loadRef.current({ limit: HISTORY_PAGE_SIZE }).then(
      (page) => {
        if (!current) return;
        setRolls(page.rolls);
        setCursor(page.nextCursor);
        setStatus("ready");
      },
      () => current && setStatus("error"),
    );
    return () => {
      current = false;
    };
  }, [attempt]);

  // A roll made while the drawer is open is added to the top.
  useEffect(() => {
    if (!latest) return;
    setRolls((list) => (list.some((roll) => roll.id === latest.id) ? list : [latest, ...list]));
  }, [latest]);

  async function more() {
    if (cursor === null) return;
    setStatus("more");
    try {
      const page = await loadRef.current({ limit: HISTORY_PAGE_SIZE, before: cursor });
      setRolls((list) => [
        ...list,
        ...page.rolls.filter((roll) => !list.some((r) => r.id === roll.id)),
      ]);
      setCursor(page.nextCursor);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
    }
  }

  return (
    <div
      role="dialog"
      aria-labelledby={`${id}-title`}
      onKeyDown={onKeyDown}
      className="absolute inset-y-0 right-0 z-10 flex w-full max-w-sm flex-col border-l border-slate-700 bg-slate-900 text-slate-50 shadow-2xl shadow-black/60"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-700 p-4">
        <h2
          id={`${id}-title`}
          ref={titleRef}
          tabIndex={-1}
          className="font-serif text-xl font-semibold"
        >
          Roll history
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 rounded-lg border border-slate-600 px-3 hover:border-amber-400"
        >
          Close
        </button>
      </div>

      <div
        className="flex-1 overflow-y-auto p-4"
        aria-busy={status === "loading" || status === "more"}
      >
        {status === "loading" ? <p>Loading…</p> : null}
        {status === "error" ? (
          <div role="alert" className="mb-3 rounded-lg bg-red-950 px-3 py-2 text-red-100">
            <p>The history could not be loaded.</p>
            <button
              type="button"
              onClick={() => setAttempt((n) => n + 1)}
              className="mt-2 min-h-11 rounded-lg border border-red-300 px-3"
            >
              Try again
            </button>
          </div>
        ) : null}
        {status !== "loading" && status !== "error" && rolls.length === 0 ? (
          <p>No rolls yet.</p>
        ) : null}

        <ul className="flex flex-col gap-2">
          {rolls.map((roll) => {
            const expanded = open === roll.id;
            const setup = expanded ? paletteSetupFor(roll.expression) : null;
            return (
              <li key={roll.id} className="rounded-xl bg-slate-800">
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={`${id}-${roll.id}`}
                  onClick={() => setOpen(expanded ? null : roll.id)}
                  className="flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-slate-700"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {roll.label ?? roll.expression}
                    </span>
                    <span className="block text-sm text-slate-300">
                      {roll.label ? `${roll.expression} · ` : ""}
                      {when(roll.rolledAt)}
                    </span>
                  </span>
                  <span className="font-serif text-2xl font-bold text-amber-400">{roll.total}</span>
                </button>
                {expanded ? (
                  <div id={`${id}-${roll.id}`} className="flex flex-col gap-3 px-3 pb-3">
                    <div className="rounded-xl bg-white text-slate-900">
                      <RollResult roll={roll} heading="h3" />
                    </div>
                    <button
                      type="button"
                      disabled={setup === null}
                      aria-describedby={setup === null ? `${id}-${roll.id}-why` : undefined}
                      onClick={() => setup && onReroll(setup)}
                      className="min-h-11 rounded-lg bg-amber-400 px-4 font-semibold text-stone-900 disabled:cursor-not-allowed disabled:bg-slate-600 disabled:text-slate-200"
                    >
                      Roll again
                    </button>
                    {setup === null ? (
                      <p id={`${id}-${roll.id}-why`} className="text-sm text-slate-300">
                        The palette cannot rebuild this roll (reroll, subtracted dice,
                        multiplication…).
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>

        {cursor !== null && status !== "loading" ? (
          <button
            type="button"
            onClick={more}
            disabled={status === "more"}
            className="mt-3 min-h-11 w-full rounded-lg border border-slate-600 hover:border-amber-400 disabled:opacity-60"
          >
            {status === "more" ? "Loading…" : "Show more"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
