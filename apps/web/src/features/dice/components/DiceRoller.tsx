"use client";

import type { DiceRoll, DiceRollRequest } from "@epiquest/schemas";
import { useId, useState, type FormEvent } from "react";
import { ApiError } from "@/shared/lib/http";
import { expressionErrorFromApi, validateExpression, type ExpressionError } from "../validation";
import { ExpressionField } from "./ExpressionField";
import { RollResult } from "./RollResult";

export interface DiceRollerProps {
  /**
   * Lance le jet. La page `/des` passe l'appel HTTP ; une autre vue (celle du MJ, par exemple)
   * peut passer son propre envoi sans changer ce composant.
   */
  roll: (request: DiceRollRequest) => Promise<DiceRoll>;
  /** Appelé après chaque jet réussi (pour mettre à jour un historique, par exemple). */
  onRolled?: (roll: DiceRoll) => void;
  initialExpression?: string;
}

/** Lanceur de dés : saisie, validation pendant la frappe, jet et résultat détaillé. */
export function DiceRoller({ roll, onRolled, initialExpression = "" }: DiceRollerProps) {
  const id = useId();
  const [expression, setExpression] = useState(initialExpression);
  const [label, setLabel] = useState("");
  const [serverError, setServerError] = useState<ExpressionError | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<DiceRoll | null>(null);

  const localError = validateExpression(expression);
  const error = localError ?? serverError;
  const canRoll = expression.trim() !== "" && localError === null && !pending;

  function changeExpression(value: string) {
    setExpression(value);
    setServerError(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!canRoll) return;
    setPending(true);
    setFailure(null);
    try {
      const trimmedLabel = label.trim();
      const rolled = await roll(
        trimmedLabel === "" ? { expression } : { expression, label: trimmedLabel },
      );
      setResult(rolled);
      onRolled?.(rolled);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 400 && caught.code !== "INVALID_INPUT") {
        setServerError(expressionErrorFromApi(caught));
      } else {
        setFailure("Le jet n'a pas pu être lancé. Vérifiez votre connexion et réessayez.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={submit} className="space-y-4" aria-label="Lancer des dés">
        <ExpressionField
          id={`${id}-expression`}
          value={expression}
          onChange={changeExpression}
          error={error}
        />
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
            className="mt-1 w-full rounded border border-slate-400 px-3 py-2"
          />
        </div>
        <button
          type="submit"
          disabled={!canRoll}
          className="rounded bg-blue-800 px-4 py-2 font-semibold text-white disabled:bg-slate-400"
        >
          {pending ? "Lancement…" : "Lancer"}
        </button>
        {failure ? <p role="alert">{failure}</p> : null}
      </form>

      {/* Annonce le résultat aux lecteurs d'écran (A11Y-10), sans répéter tout le détail visuel. */}
      <p role="status" aria-label="Résultat du jet" className="sr-only">
        {result
          ? `${result.label ? `${result.label} : ` : ""}${result.total}. ${result.detail}`
          : ""}
      </p>

      {result ? <RollResult roll={result} /> : null}
    </div>
  );
}
