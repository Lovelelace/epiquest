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

/** Silhouette de chaque dé dans la palette (vue de face, dans un carré de 100). */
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
  { mode: "advantage", label: "Avantage" },
  { mode: "disadvantage", label: "Désavantage" },
];

const SECONDARY =
  "rounded-lg border border-slate-600 bg-slate-800 text-slate-50 hover:border-amber-400 disabled:cursor-not-allowed disabled:opacity-50";

export interface DicePaletteProps {
  pool: DicePool;
  bonus: number;
  mode: RollMode;
  disabled: boolean;
  onPoolChange: (pool: DicePool) => void;
  onBonusChange: (bonus: number) => void;
  onModeChange: (mode: RollMode) => void;
}

/** Choix des dés à lancer : un bouton par dé, le bonus, et l'avantage pour un d20 seul. */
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
      aria-labelledby={`${id}-titre`}
      className="flex flex-col gap-5 rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-50"
    >
      <h2 id={`${id}-titre`} className="font-serif text-xl font-semibold">
        Vos dés
      </h2>

      <div className="grid grid-cols-3 gap-2">
        {PALETTE_DICE.map((die) => (
          <button
            key={die}
            type="button"
            disabled={disabled || !canAddDie(pool, die, mode)}
            onClick={() => onPoolChange({ ...pool, [die]: pool[die] + 1 })}
            aria-label={`Ajouter un d${die}${pool[die] > 0 ? ` (${pool[die]} sur le plateau)` : ""}`}
            className={`${SECONDARY} relative flex min-h-[72px] flex-col items-center justify-center gap-1 px-1 py-2`}
          >
            <svg width="34" height="34" viewBox="0 0 100 100" aria-hidden="true">
              <polygon
                points={SHAPES[die]}
                fill="#f4ead7"
                stroke="#8a6a3c"
                strokeWidth="5"
                strokeLinejoin="round"
              />
            </svg>
            <span className="font-semibold">d{die}</span>
            {pool[die] > 0 ? (
              <span
                aria-hidden="true"
                className="absolute right-1.5 top-1.5 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-amber-400 px-1 text-sm font-bold text-stone-900"
              >
                {pool[die]}
              </span>
            ) : null}
          </button>
        ))}
      </div>
      {full ? (
        <p className="text-sm text-slate-300">Plateau plein : {MAX_TRAY_DICE} dés au maximum.</p>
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
            aria-label="Diminuer le bonus"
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
            aria-label="Augmenter le bonus"
            className={`${SECONDARY} h-11 w-11 text-xl`}
          >
            +
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span id={`${id}-mode`} className="font-semibold">
          Jet de d20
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
                    ? "border-amber-400 bg-amber-400 text-stone-900"
                    : "border-slate-600 bg-slate-800 text-slate-50 hover:border-amber-400"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <p className="text-sm text-slate-300">
          {advantage
            ? "L'avantage lance 2d20 et garde le meilleur ; le désavantage garde le pire."
            : "Avantage et désavantage : avec exactement un d20 sur le plateau."}
        </p>
      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          onPoolChange(EMPTY_POOL);
          onModeChange("normal");
        }}
        className={`${SECONDARY} min-h-11 self-start bg-transparent px-4`}
      >
        Vider le plateau
      </button>
    </section>
  );
}
