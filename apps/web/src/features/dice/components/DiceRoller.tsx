"use client";

import type { DiceRoll, DiceRollRequest } from "@epiquest/schemas";
import { useId, useRef, useState } from "react";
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
import { DicePalette } from "./DicePalette";
import { DiceTray, type DiceTrayHandle } from "./DiceTray";
import { RollResult } from "./RollResult";

export interface DiceRollerProps {
  /**
   * Lance le jet. La page `/des` passe l'appel HTTP ; une autre vue (celle du MJ, par exemple)
   * peut passer son propre envoi sans changer ce composant.
   */
  roll: (request: DiceRollRequest) => Promise<DiceRoll>;
  /** Appelé après chaque jet réussi, une fois les dés arrêtés (pour un historique, par exemple). */
  onRolled?: (roll: DiceRoll) => void;
  /** Dés posés sur le plateau à l'ouverture. Par défaut, un d20. */
  initialPool?: DicePool;
}

const ONE_D20: DicePool = { ...EMPTY_POOL, 20: 1 };

/**
 * Lanceur de dés : on choisit ses dés dans la palette, on les voit sur le plateau, et le bouton
 * « Lancer les dés » les fait rouler. Le serveur tire les valeurs ; le plateau ne fait que les montrer.
 */
export function DiceRoller({ roll, onRolled, initialPool = ONE_D20 }: DiceRollerProps) {
  const id = useId();
  const tray = useRef<DiceTrayHandle>(null);
  const [pool, setPool] = useState<DicePool>(initialPool);
  const [bonus, setBonus] = useState(0);
  const [mode, setMode] = useState<RollMode>("normal");
  const [label, setLabel] = useState("");
  const [rolling, setRolling] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [result, setResult] = useState<DiceRoll | null>(null);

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
      // Les dés roulent pendant que le serveur répond ; ils s'arrêtent sur les valeurs qu'il a tirées.
      const faces = request.then((rolled) => physicalResults(planned, rolled.groups));
      await (tray.current ? tray.current.roll(kinds, faces) : faces);
      const rolled = await request;
      setResult(rolled);
      onRolled?.(rolled);
    } catch {
      setFailure("Le jet n'a pas pu être lancé. Vérifiez votre connexion et réessayez.");
    } finally {
      setRolling(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <div className="lg:w-80 lg:flex-none">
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
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <DiceTray ref={tray} kinds={kinds} />

        <div className="flex flex-wrap items-end gap-4">
          <button
            type="button"
            onClick={launch}
            disabled={!canRoll}
            className="min-h-14 rounded-xl bg-amber-400 px-7 font-serif text-xl font-bold text-stone-900 disabled:cursor-not-allowed disabled:bg-slate-500 disabled:text-slate-100"
          >
            {rolling ? "Les dés roulent…" : "Lancer les dés"}
          </button>
          <div className="min-w-48 flex-1">
            <label htmlFor={`${id}-libelle`} className="block font-medium">
              Libellé (facultatif)
            </label>
            <input
              id={`${id}-libelle`}
              type="text"
              value={label}
              maxLength={100}
              onChange={(event) => setLabel(event.target.value)}
              className="mt-1 w-full rounded border border-slate-400 px-3 py-2"
            />
          </div>
        </div>
        <p className="text-slate-700">
          {expression === "" ? "Aucun dé choisi." : `Jet : ${expression}`}
        </p>
        {failure ? <p role="alert">{failure}</p> : null}

        {/* Annonce le résultat aux lecteurs d'écran (A11Y-10), une fois les dés arrêtés. */}
        <p role="status" aria-label="Résultat du jet" className="sr-only">
          {result
            ? `${result.label ? `${result.label} : ` : ""}${result.total}. ${result.detail}`
            : ""}
        </p>

        {result ? <RollResult roll={result} /> : null}
      </div>
    </div>
  );
}
