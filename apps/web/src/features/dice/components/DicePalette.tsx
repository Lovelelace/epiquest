"use client";

import { useId } from "react";
import {
  EMPTY_POOL,
  MAX_BONUS,
  MAX_TRAY_DICE,
  PALETTE_DICE,
  canAddDie,
  canUseAdvantage,
  effectiveMode,
  type DicePool,
  type PaletteDie,
  type RollMode,
} from "../palette";

/** Outline of each die in the palette (front view, in a 100-unit square). */
const SHAPES: Record<PaletteDie, string> = {
  4: "50,8 94,88 6,88",
  6: "14,14 86,14 86,86 14,86",
  8: "50,4 94,50 50,96 6,50",
  10: "50,4 92,42 50,96 8,42",
  12: "50,5 95,38 78,92 22,92 5,38",
  20: "50,4 92,27 92,73 50,96 8,73 8,27",
  100: "50,4 92,42 50,96 8,42",
};

const MODES: { mode: RollMode; label: string }[] = [
  { mode: "normal", label: "Normal" },
  { mode: "advantage", label: "Advantage" },
  { mode: "disadvantage", label: "Disadvantage" },
];

const SECONDARY =
  "rounded-lg border border-tavern-600 bg-tavern-800 text-parchment-100 hover:border-gold-400 disabled:cursor-not-allowed disabled:opacity-50";

export interface DicePaletteProps {
  pool: DicePool;
  bonus: number;
  mode: RollMode;
  disabled: boolean;
  onPoolChange: (pool: DicePool) => void;
  onBonusChange: (bonus: number) => void;
  onModeChange: (mode: RollMode) => void;
}

/** Choice of dice to roll: one button per die, the bonus, and advantage for a single d20. */
export function DicePalette({
  pool,
  bonus,
  mode,
  disabled,
  onPoolChange,
  onBonusChange,
  onModeChange,
}: DicePaletteProps) {
  const id = useId();
  const advantage = canUseAdvantage(pool);
  const current = effectiveMode(pool, mode);
  const full = PALETTE_DICE.every((die) => !canAddDie(pool, die, mode));

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-5 rounded-xl border border-tavern-600 bg-linear-to-b from-tavern-750 to-tavern-850 p-5 text-parchment-100"
    >
      <h2 id={`${id}-title`} className="font-display text-xl font-bold text-parchment-50">
        Your dice
      </h2>

      <div className="grid grid-cols-3 gap-2">
        {PALETTE_DICE.map((die) => (
          <button
            key={die}
            type="button"
            disabled={disabled || !canAddDie(pool, die, mode)}
            onClick={() => onPoolChange({ ...pool, [die]: pool[die] + 1 })}
            aria-label={`Add a d${die}${pool[die] > 0 ? ` (${pool[die]} in the tray)` : ""}`}
            className={`${SECONDARY} relative flex min-h-[72px] flex-col items-center justify-center gap-1 px-1 py-2`}
          >
            <svg width="34" height="34" viewBox="0 0 100 100" aria-hidden="true">
              <polygon
                points={SHAPES[die]}
                fill="var(--color-parchment-100)"
                stroke="var(--color-gold-700)"
                strokeWidth="5"
                strokeLinejoin="round"
              />
            </svg>
            <span className="font-semibold">d{die}</span>
            {pool[die] > 0 ? (
              <span
                aria-hidden="true"
                className="absolute right-1.5 top-1.5 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-gold-400 px-1 text-sm font-bold text-ink"
              >
                {pool[die]}
              </span>
            ) : null}
          </button>
        ))}
      </div>
      {full ? (
        <p className="text-sm text-parchment-300">Tray full: {MAX_TRAY_DICE} dice at most.</p>
      ) : null}

      <div className="flex flex-col gap-2">
        <span id={`${id}-bonus`} className="font-semibold">
          Bonus
        </span>
        <div role="group" aria-labelledby={`${id}-bonus`} className="flex items-center gap-3">
          <button
            type="button"
            disabled={disabled || bonus <= -MAX_BONUS}
            onClick={() => onBonusChange(bonus - 1)}
            aria-label="Decrease bonus"
            className={`${SECONDARY} h-11 w-11 text-xl`}
          >
            −
          </button>
          <output aria-live="polite" className="min-w-16 text-center text-2xl font-bold">
            {bonus > 0 ? `+${bonus}` : bonus}
          </output>
          <button
            type="button"
            disabled={disabled || bonus >= MAX_BONUS}
            onClick={() => onBonusChange(bonus + 1)}
            aria-label="Increase bonus"
            className={`${SECONDARY} h-11 w-11 text-xl`}
          >
            +
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span id={`${id}-mode`} className="font-semibold">
          d20 roll
        </span>
        <div role="group" aria-labelledby={`${id}-mode`} className="flex flex-wrap gap-2">
          {MODES.map(({ mode: option, label }) => {
            const pressed = current === option;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={pressed}
                disabled={disabled || (option !== "normal" && !advantage)}
                onClick={() => onModeChange(option)}
                className={`min-h-11 flex-auto whitespace-nowrap rounded-lg border px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
                  pressed
                    ? "border-gold-400 bg-gold-400 text-ink"
                    : "border-tavern-600 bg-tavern-800 text-parchment-100 hover:border-gold-400"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <p className="text-sm text-parchment-300">
          {advantage
            ? "Advantage rolls 2d20 and keeps the higher; disadvantage keeps the lower."
            : "Advantage and disadvantage: with exactly one d20 in the tray."}
        </p>
      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          onPoolChange(EMPTY_POOL);
          onModeChange("normal");
        }}
        className={`${SECONDARY} min-h-11 self-start px-4 font-semibold`}
      >
        Clear the tray
      </button>
    </section>
  );
}
