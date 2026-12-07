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
   * Lance le jet. La page `/des` passe l'appel HTTP ; une autre vue (celle du MJ, par exemple)
   * peut passer son propre envoi sans changer ce composant. Une `RollRefusedError` est montrée
   * telle quelle ; toute autre erreur donne un message de connexion.
   */
  roll: (request: DiceRollRequest) => Promise<DiceRoll>;
  /** Appelé après chaque jet réussi, une fois les dés arrêtés (pour un historique, par exemple). */
  onRolled?: (roll: DiceRoll) => void;
  /** Dés posés sur le plateau à l'ouverture. Par défaut, un d20. */
  initialPool?: DicePool;
  /**
   * Charge une page de l'historique (`getDiceRolls` sur la page `/des`). Sans elle, pas de bouton
   * « Historique » : une vue peut s'en passer, ou en montrer un autre.
   */
  history?: (query: DiceHistoryQuery) => Promise<DiceRollsPage>;
}

const ONE_D20: DicePool = { ...EMPTY_POOL, 20: 1 };
/** Préférence de bruitage, gardée dans le navigateur. */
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
    // Stockage indisponible (navigation privée…) : le réglage vaut pour cette visite seulement.
  }
}

/**
 * Lanceur de dés : on choisit ses dés dans la palette, on les voit sur le plateau, et le bouton
 * « Lancer les dés » les fait rouler. Le serveur tire les valeurs ; le plateau ne fait que les montrer.
 *
 * Il remplit son parent : posez-le dans un cadre dimensionné (`h-dvh`, une colonne de la vue MJ…).
 * Large d'au moins 48rem, il met la palette à gauche du plateau ; plus étroit, au-dessus.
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
  /** Dernier jet lancé ici, pour l'ajouter en haut de l'historique. */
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

  // Lu après le premier rendu : le rendu serveur ne connaît pas le stockage du navigateur.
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
      // Les dés roulent pendant que le serveur répond ; ils s'arrêtent sur les valeurs qu'il a tirées.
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
          : "Le jet n'a pas pu être lancé. Vérifiez votre connexion et réessayez.",
      );
    } finally {
      setRolling(false);
    }
  }

  return (
    // Le lanceur remplit le cadre que lui donne la vue qui l'accueille. Sa mise en page suit la
    // largeur de ce cadre (requêtes de conteneur), pas celle de l'écran.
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
            <label htmlFor={`${id}-libelle`} className="block font-medium">
              Libellé (facultatif)
            </label>
            <input
              id={`${id}-libelle`}
              type="text"
              value={label}
              maxLength={100}
              onChange={(event) => setLabel(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-slate-50"
            />
          </div>
          <p className="text-slate-300">
            {expression === "" ? "Aucun dé choisi." : `Jet : ${expression}`}
          </p>
          {failure ? (
            <p role="alert" className="rounded-lg bg-red-950 px-3 py-2 text-red-100">
              {failure}
            </p>
          ) : null}

          {/* Annonce le résultat aux lecteurs d'écran (A11Y-10), une fois les dés arrêtés. */}
          <p role="status" aria-label="Résultat du jet" className="sr-only">
            {result
              ? `${result.label ? `${result.label} : ` : ""}${result.total}. ${result.detail}`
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
              Bruitage
            </button>
            {history ? (
              <button
                ref={historyButton}
                type="button"
                aria-expanded={historyOpen}
                onClick={() => (historyOpen ? closeHistory() : setHistoryOpen(true))}
                className="flex min-h-11 items-center rounded-xl bg-black/60 px-3 text-sm font-semibold text-slate-50 hover:bg-black/75"
              >
                Historique
              </button>
            ) : null}
          </div>
          {history && historyOpen ? (
            <DiceHistory load={history} latest={latest} onReroll={reroll} onClose={closeHistory} />
          ) : null}
          {result ? (
            // Le total en grand, par-dessus le plateau. Les lecteurs d'écran ont déjà l'annonce.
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
              {rolling ? "Les dés roulent…" : "Lancer les dés"}
            </button>
          </div>
        </DiceTray>
      </div>
    </div>
  );
}
