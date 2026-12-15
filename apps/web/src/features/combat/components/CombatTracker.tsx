"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { monsterCombatant, rollInitiative } from "../api";
import {
  combatReducer,
  EMPTY_COMBAT,
  loadCombat,
  missingInitiative,
  numberedNames,
  turnOrder,
} from "../tracker";
import { AddCombatants } from "./AddCombatants";
import { CombatantCard } from "./CombatantCard";

/** Where the fight is kept between visits, in this browser. */
export const COMBAT_STORAGE_KEY = "epiquest.combat.v1";

function newId(): string {
  return crypto.randomUUID();
}

/**
 * GM combat tracker: combatants in initiative order, rounds and turns, hit points and
 * conditions. Initiative is rolled by the server. The fight is saved in the browser.
 */
export function CombatTracker({ addMonster }: { addMonster?: string }) {
  const [state, dispatch] = useReducer(combatReducer, EMPTY_COMBAT);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isRolling, setIsRolling] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const addedFromLink = useRef(false);

  useEffect(() => {
    dispatch({ type: "load", state: loadCombat(window.localStorage.getItem(COMBAT_STORAGE_KEY)) });
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    if (isLoaded) window.localStorage.setItem(COMBAT_STORAGE_KEY, JSON.stringify(state));
  }, [state, isLoaded]);

  const order = turnOrder(state.combatants);
  const current = order.find((combatant) => combatant.id === state.turnId) ?? null;
  const missing = missingInitiative(state);

  const currentName = current?.name;
  useEffect(() => {
    if (state.round > 0 && currentName) setMessage(`Round ${state.round}: ${currentName}'s turn.`);
  }, [state.round, state.turnId, currentName]);

  async function addMonsters(slug: string, count: number) {
    try {
      const monster = await monsterCombatant(slug);
      const names = numberedNames(monster.name, count, state.combatants);
      dispatch({
        type: "add",
        combatants: names.map((name) => ({ ...monster, name, id: newId() })),
      });
      setMessage(`${names.join(", ")} added.`);
      setError(null);
    } catch {
      setError("The monster could not be added. Try again.");
    }
  }

  useEffect(() => {
    if (!isLoaded || !addMonster || addedFromLink.current) return;
    addedFromLink.current = true;
    void addMonsters(addMonster, 1);
  }, [isLoaded, addMonster]);

  async function rollMissing() {
    setIsRolling(true);
    setError(null);
    try {
      for (const combatant of missing) {
        const roll = await rollInitiative(combatant.name, combatant.initiativeBonus);
        dispatch({
          type: "set-initiative",
          id: combatant.id,
          initiative: roll.total,
          detail: roll.detail,
        });
      }
      setMessage("Initiative rolled: the combatants are in turn order.");
    } catch {
      setError("The initiative roll failed. Try again, or type the initiative in.");
    } finally {
      setIsRolling(false);
    }
  }

  return (
    <div className="grid gap-8">
      <section
        aria-labelledby="turn-title"
        className="grid gap-3 rounded border-2 border-slate-800 bg-slate-900 p-4 text-slate-100"
      >
        <h2 id="turn-title" className="text-2xl font-bold">
          {state.round === 0
            ? "Not started"
            : `Round ${state.round}${current ? `: ${current.name}'s turn` : ""}`}
        </h2>
        <div className="flex flex-wrap gap-2">
          {state.round === 0 ? (
            <>
              <button
                type="button"
                disabled={missing.length === 0 || isRolling}
                onClick={() => void rollMissing()}
                className="rounded bg-amber-400 px-4 py-2 font-semibold text-slate-900 disabled:opacity-50"
              >
                {isRolling ? "Rolling…" : `Roll initiative (${missing.length})`}
              </button>
              <button
                type="button"
                disabled={state.combatants.length === 0 || missing.length > 0}
                aria-describedby={missing.length > 0 ? "start-blocked" : undefined}
                onClick={() => dispatch({ type: "start" })}
                className="rounded bg-white px-4 py-2 font-semibold text-slate-900 disabled:opacity-50"
              >
                Start the combat
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => dispatch({ type: "previous" })}
                className="rounded border border-slate-300 px-4 py-2"
              >
                Previous turn
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: "next" })}
                className="rounded bg-amber-400 px-4 py-2 font-semibold text-slate-900"
              >
                Next turn
              </button>
              <button
                type="button"
                onClick={() => {
                  dispatch({ type: "end" });
                  setMessage("The combat ends.");
                }}
                className="rounded border border-slate-300 px-4 py-2"
              >
                End the combat
              </button>
            </>
          )}
        </div>
        {state.round === 0 && missing.length > 0 && (
          <p id="start-blocked">
            Waiting for initiative: {missing.map((combatant) => combatant.name).join(", ")}. Roll
            it, or type it in each card.
          </p>
        )}
        {state.round === 0 && state.combatants.length === 0 && (
          <p>Add characters and monsters below to start.</p>
        )}
        <p role="status" className="sr-only">
          {message}
        </p>
        {error && (
          <p role="alert" className="font-semibold text-amber-300">
            {error}
          </p>
        )}
      </section>

      {order.length > 0 && (
        <section aria-labelledby="order-title" className="grid gap-3">
          <h2 id="order-title" className="text-2xl font-bold">
            Turn order
          </h2>
          <ol className="grid gap-3">
            {order.map((combatant) => (
              <li key={combatant.id}>
                <CombatantCard
                  combatant={combatant}
                  isCurrent={combatant.id === state.turnId}
                  dispatch={dispatch}
                />
              </li>
            ))}
          </ol>
          <div>
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Remove every combatant and the log?")) {
                  dispatch({ type: "clear" });
                  setMessage("The tracker is empty.");
                }
              }}
              className="text-red-800 underline"
            >
              Clear the tracker
            </button>
          </div>
        </section>
      )}

      <AddCombatants
        onAddCharacter={(character) => {
          dispatch({
            type: "add",
            combatants: [{ ...character, id: newId(), kind: "character", monster: null }],
          });
          setMessage(`${character.name} added.`);
        }}
        onAddMonster={addMonsters}
      />

      {state.log.length > 0 && (
        <section aria-labelledby="log-title" className="grid gap-2">
          <h2 id="log-title" className="text-2xl font-bold">
            Combat log
          </h2>
          <ol className="grid gap-1 text-sm">
            {state.log.map((entry, index) => (
              <li key={`${state.log.length - index}-${entry}`}>{entry}</li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
