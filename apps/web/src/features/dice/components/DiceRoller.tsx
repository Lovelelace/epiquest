"use client";

import type { DiceRoll, DiceRollRequest, DiceRollsPage } from "@epiquest/schemas";
import { useEffect, useId, useRef, useState } from "react";
import {
  EMPTY_POOL,
  buildExpression,
  effectiveMode,
  physicalKinds,
  physicalResults,
  plannedGroups,
  type DicePool,
  type RollMode,
} from "../palette";
import { RollRefusedError, type DiceHistoryQuery } from "../api";
import type { PaletteSetup } from "../history";
import { DiceHistory } from "./DiceHistory";
import { DiceOdds } from "./DiceOdds";
import { DicePalette } from "./DicePalette";
import { DiceTray, type DiceTrayHandle } from "./DiceTray";
import { RollResult } from "./RollResult";

export interface DiceRollerProps {
  /**
   * Makes the roll. The `/dice` page passes the HTTP call; another view (the GM view, for
   * example) can pass its own sender without changing this component. A `RollRefusedError` is
   * shown as is; any other error gives a connection message.
   */
  roll: (request: DiceRollRequest) => Promise<DiceRoll>;
  /** Called after each successful roll, once the dice have stopped (for a history, for example). */
  onRolled?: (roll: DiceRoll) => void;
  /** Dice placed in the tray on open. Defaults to one d20. */
  initialPool?: DicePool;
  /**
   * Loads a page of history (`getDiceRolls` on the `/dice` page). Without it, there is no
   * "History" button: a view can do without it, or show a different one.
   */
  history?: (query: DiceHistoryQuery) => Promise<DiceRollsPage>;
}

const ONE_D20: DicePool = { ...EMPTY_POOL, 20: 1 };
/** Sound effects preference, stored in the browser. */
const SOUND_KEY = "epiquest.des.bruitage";

function readSound(): boolean {
  try {
    return window.localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

function saveSound(on: boolean): void {
  try {
    window.localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    // Storage unavailable (private browsing…): the setting only lasts for this visit.
  }
}

/**
 * Dice roller: pick dice in the palette, see them in the dice tray, and the "Roll the dice" button
 * throws them. The server rolls the values; the tray only shows them.
 *
 * It fills its parent: put it in a sized frame (`h-dvh`, a column of the GM view…). At least 48rem
 * wide, it puts the palette to the left of the tray; narrower, above it.
 */
export function DiceRoller({ roll, onRolled, initialPool = ONE_D20, history }: DiceRollerProps) {
  const id = useId();
  const tray = useRef<DiceTrayHandle>(null);
  const [pool, setPool] = useState<DicePool>(initialPool);
  const [bonus, setBonus] = useState(0);
  const [mode, setMode] = useState<RollMode>("normal");
  const [label, setLabel] = useState("");
  const [rolling, setRolling] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [result, setResult] = useState<DiceRoll | null>(null);
  const [sound, setSound] = useState(true);
  const [historyOpen, setHistoryOpen] = useState(false);
  const historyButton = useRef<HTMLButtonElement>(null);
  /** Last roll made here, to add it to the top of the history. */
  const [latest, setLatest] = useState<DiceRoll | null>(null);

  function closeHistory() {
    setHistoryOpen(false);
    historyButton.current?.focus();
  }

  function reroll(setup: PaletteSetup) {
    setPool(setup.pool);
    setBonus(setup.bonus);
    setMode(setup.mode);
    setResult(null);
    closeHistory();
  }

  // Read after the first render: server rendering does not know the browser's storage.
  useEffect(() => setSound(readSound()), []);

  const chosenMode = effectiveMode(pool, mode);
  const planned = plannedGroups(pool, chosenMode);
  const kinds = physicalKinds(planned);
  const expression = buildExpression(pool, bonus, chosenMode);
  const canRoll = expression !== "" && !rolling;

  async function launch() {
    if (!canRoll) return;
    setRolling(true);
    setFailure(null);
    setResult(null);
    const trimmedLabel = label.trim();
    const request = roll(
      trimmedLabel === "" ? { expression } : { expression, label: trimmedLabel },
    );
    try {
      // The dice roll while the server responds; they stop on the values it rolled.
      const faces = request.then((rolled) => physicalResults(planned, rolled.groups));
      await (tray.current ? tray.current.roll(kinds, faces) : faces);
      const rolled = await request;
      setResult(rolled);
      setLatest(rolled);
      onRolled?.(rolled);
    } catch (error) {
      setFailure(
        error instanceof RollRefusedError
          ? error.message
          : "The roll could not be made. Check your connection and try again.",
      );
    } finally {
      setRolling(false);
    }
  }

  return (
    // The roller fills the frame given by its host view. Its layout follows that frame's width
    // (container queries), not the screen's.
    <div className="@container h-full w-full">
      <div className="flex h-full min-h-0 flex-col overflow-y-auto bg-[#15181d] text-slate-50 @3xl:flex-row @3xl:overflow-hidden">
        <aside className="relative flex shrink-0 flex-col gap-4 p-4 @3xl:w-80 @3xl:overflow-y-auto @3xl:border-r @3xl:border-slate-800">
          <DicePalette
            pool={pool}
            bonus={bonus}
            mode={chosenMode}
            disabled={rolling}
            onPoolChange={(next) => {
              setPool(next);
              setResult(null);
            }}
            onBonusChange={(next) => {
              setBonus(next);
              setResult(null);
            }}
            onModeChange={(next) => {
              setMode(next);
              setResult(null);
            }}
          />
          <DiceOdds expression={expression} />
          <div>
            <label htmlFor={`${id}-label`} className="block font-medium">
              Label (optional)
            </label>
            <input
              id={`${id}-label`}
              type="text"
              value={label}
              maxLength={100}
              onChange={(event) => setLabel(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-slate-50"
            />
          </div>
          <p className="text-slate-300">
            {expression === "" ? "No dice chosen." : `Roll: ${expression}`}
          </p>
          {failure ? (
            <p role="alert" className="rounded-lg bg-red-950 px-3 py-2 text-red-100">
              {failure}
            </p>
          ) : null}

          {/* Announces the result to screen readers (A11Y-10), once the dice have stopped. */}
          <p role="status" aria-label="Roll result" className="sr-only">
            {result
              ? `${result.label ? `${result.label}: ` : ""}${result.total}. ${result.detail}`
              : ""}
          </p>

          {result ? (
            <div className="rounded-xl bg-white text-slate-900">
              <RollResult roll={result} />
            </div>
          ) : null}
        </aside>

        <DiceTray ref={tray} kinds={kinds} sound={sound} className="min-h-[360px] flex-1">
          <div className="absolute left-4 top-4 flex gap-2">
            <button
              type="button"
              aria-pressed={sound}
              onClick={() => {
                setSound(!sound);
                saveSound(!sound);
              }}
              className="flex min-h-11 items-center gap-2 rounded-xl bg-black/60 px-3 text-sm font-semibold text-slate-50 hover:bg-black/75"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
                {sound ? (
                  <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
                ) : (
                  <path d="M17 9l5 6M22 9l-5 6" />
                )}
              </svg>
              Sound effects
            </button>
            {history ? (
              <button
                ref={historyButton}
                type="button"
                aria-expanded={historyOpen}
                onClick={() => (historyOpen ? closeHistory() : setHistoryOpen(true))}
                className="flex min-h-11 items-center rounded-xl bg-black/60 px-3 text-sm font-semibold text-slate-50 hover:bg-black/75"
              >
                History
              </button>
            ) : null}
          </div>
          {history && historyOpen ? (
            <DiceHistory load={history} latest={latest} onReroll={reroll} onClose={closeHistory} />
          ) : null}
          {result ? (
            // The total in large type, over the tray. Screen readers already have the announcement.
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-4 top-4 rounded-2xl bg-black/60 px-6 py-3 text-right"
            >
              <p className="text-sm font-semibold uppercase tracking-wide text-amber-200">
                {result.label ?? "Total"}
              </p>
              <p className="font-serif text-6xl font-bold leading-none text-amber-400 @3xl:text-7xl">
                {result.total}
              </p>
            </div>
          ) : null}
          <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center">
            <button
              type="button"
              onClick={launch}
              disabled={!canRoll}
              className="pointer-events-auto min-h-14 rounded-xl bg-amber-400 px-8 font-serif text-xl font-bold text-stone-900 shadow-lg shadow-black/40 disabled:cursor-not-allowed disabled:bg-slate-500 disabled:text-slate-100"
            >
              {rolling ? "Rolling…" : "Roll the dice"}
            </button>
          </div>
        </DiceTray>
      </div>
    </div>
  );
}
