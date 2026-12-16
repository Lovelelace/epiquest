"use client";

import {
  TABLE_EVENTS,
  type CombatAction,
  type TableAck,
  type TableState,
  type TableToken,
} from "@epiquest/schemas";
import { useState } from "react";
import { describeCombat, orderedCombatants, type OrderedCombatant } from "../combat-labels";
import type { SendAction } from "./GmControls";
import { CombatOrder } from "./CombatOrder";
import { ConditionToggles } from "./ConditionToggles";
import { TokenStatBlock } from "./TokenStatBlock";

const FIELD = "w-16 rounded border border-slate-500 px-2 py-1";
const BUTTON =
  "min-h-6 rounded border-2 border-slate-900 bg-white px-3 py-1 font-medium hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50";
const PRIMARY =
  "min-h-6 rounded border-2 border-slate-900 bg-slate-900 px-3 py-1 font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50";

/**
 * GM combat on the table, like a virtual tabletop's combat tracker: tokens join the combat,
 * initiative is rolled by the server, turns pass, damage and healing change the tokens' HP. Every
 * change is synchronized: players see the turn order and whose turn it is.
 */
export function GmCombatPanel({ state, send }: { state: TableState; send: SendAction }) {
  const [feedback, setFeedback] = useState("");
  const [toAdd, setToAdd] = useState("");
  const [bonuses, setBonuses] = useState<Record<string, string>>({});
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const { combat, campaignId } = state;
  const tokens = new Map(state.tokens.map((token) => [token.id, token]));
  const inCombat = new Set(combat?.combatants.map((combatant) => combatant.tokenId) ?? []);
  const outside = state.tokens.filter((token) => !inCombat.has(token.id));
  const fighters = outside.filter((token) => token.hitPoints !== null);
  const order = combat === null ? [] : orderedCombatants(combat, state.tokens);
  const missing = order.filter((combatant) => combatant.initiative === null);
  const isStarted = combat !== null && combat.round > 0;

  function report(ack: TableAck, success: string): boolean {
    setFeedback(ack.ok ? success : `Refused: ${ack.error.message}`);
    return ack.ok;
  }

  async function act(action: CombatAction, success: string): Promise<void> {
    report(await send(TABLE_EVENTS.combat, { campaignId, action }), success);
  }

  async function roll(combatant: OrderedCombatant): Promise<boolean> {
    const token = tokens.get(combatant.tokenId);
    const modifier = Number(bonuses[combatant.tokenId] ?? token?.initiativeBonus ?? 0);
    if (!Number.isInteger(modifier) || modifier < -10 || modifier > 20) {
      setFeedback(
        `The initiative bonus of ${combatant.name} must be a whole number from -10 to 20.`,
      );
      return false;
    }
    const ack = await send(TABLE_EVENTS.rollInitiative, {
      campaignId,
      tokenId: combatant.tokenId,
      modifier,
    });
    const total = ack.ok ? ack.roll?.total : undefined;
    return report(ack, `${combatant.name} rolls ${total ?? "?"} for initiative.`);
  }

  async function rollMissing(): Promise<void> {
    for (const combatant of missing) {
      if (!(await roll(combatant))) return;
    }
    setFeedback(`Initiative rolled for ${missing.map((combatant) => combatant.name).join(", ")}.`);
  }

  async function changeHitPoints(token: TableToken, direction: -1 | 1): Promise<void> {
    if (token.hitPoints === null) return;
    const amount = Number(amounts[token.id] ?? "");
    if (!Number.isInteger(amount) || amount <= 0) {
      setFeedback(`Type a whole number of hit points for ${token.name} first.`);
      return;
    }
    const { current, maximum } = token.hitPoints;
    const next = Math.min(maximum, Math.max(0, current + direction * amount));
    const ack = await send(TABLE_EVENTS.setHitPoints, {
      campaignId,
      tokenId: token.id,
      current: next,
    });
    if (
      report(
        ack,
        `${token.name}: ${next} / ${maximum} HP${next > 0 ? "" : token.kind === "character" ? ", down" : ", defeated"}.`,
      )
    ) {
      setAmounts((previous) => ({ ...previous, [token.id]: "" }));
    }
  }

  function details(combatant: OrderedCombatant) {
    const token = tokens.get(combatant.tokenId);
    if (token === undefined) return null;
    return (
      <div className="mt-2 flex flex-wrap items-end gap-2 text-sm">
        {token.hitPoints === null ? null : (
          <>
            <span className="min-w-20">
              {token.hitPoints.current} / {token.hitPoints.maximum} HP
              {token.hitPoints.current === 0
                ? token.kind === "character"
                  ? ", down"
                  : ", defeated"
                : ""}
            </span>
            <label className="flex flex-col">
              <span>
                Amount <span className="sr-only">for {token.name}</span>
              </span>
              <input
                type="number"
                min={1}
                inputMode="numeric"
                className={FIELD}
                value={amounts[token.id] ?? ""}
                onChange={(event) =>
                  setAmounts((previous) => ({ ...previous, [token.id]: event.target.value }))
                }
              />
            </label>
            <button
              type="button"
              className={BUTTON}
              onClick={() => void changeHitPoints(token, -1)}
            >
              Damage <span className="sr-only">{token.name}</span>
            </button>
            <button type="button" className={BUTTON} onClick={() => void changeHitPoints(token, 1)}>
              Heal <span className="sr-only">{token.name}</span>
            </button>
          </>
        )}
        <label className="flex flex-col">
          <span>
            Initiative bonus <span className="sr-only">for {token.name}</span>
          </span>
          <input
            type="number"
            min={-10}
            max={20}
            inputMode="numeric"
            className={FIELD}
            value={bonuses[token.id] ?? String(token.initiativeBonus)}
            onChange={(event) =>
              setBonuses((previous) => ({ ...previous, [token.id]: event.target.value }))
            }
          />
        </label>
        <button type="button" className={BUTTON} onClick={() => void roll(combatant)}>
          Roll initiative <span className="sr-only">for {token.name}</span>
        </button>
        <button
          type="button"
          className={BUTTON}
          onClick={() =>
            void act({ type: "remove", tokenId: token.id }, `${token.name} leaves the combat.`)
          }
        >
          Remove <span className="sr-only">{token.name} from the combat</span>
        </button>
        <ConditionToggles token={token} campaignId={campaignId} send={send} />
        {token.monster === null ? null : <TokenStatBlock slug={token.monster} name={token.name} />}
      </div>
    );
  }

  return (
    <section aria-labelledby="gm-combat-title" className="space-y-4">
      <h2 id="gm-combat-title" className="text-lg font-semibold">
        Combat
      </h2>
      <p className="font-medium">{describeCombat(combat, state.tokens)}</p>
      <p role="status" className="min-h-6 font-medium">
        {feedback}
      </p>

      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1">
          Token to add
          <select
            className="rounded border border-slate-500 px-2 py-1"
            value={toAdd}
            onChange={(event) => setToAdd(event.target.value)}
          >
            <option value="">Choose a token</option>
            {outside.map((token) => (
              <option key={token.id} value={token.id}>
                {token.name}
                {token.isVisibleToPlayers ? "" : " (hidden)"}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={BUTTON}
          disabled={toAdd === ""}
          onClick={() => {
            const token = tokens.get(toAdd);
            if (token === undefined) return;
            setToAdd("");
            void act({ type: "add", tokenIds: [token.id] }, `${token.name} joins the combat.`);
          }}
        >
          Add to the combat
        </button>
        <button
          type="button"
          className={BUTTON}
          disabled={fighters.length === 0}
          onClick={() =>
            void act(
              { type: "add", tokenIds: fighters.map((token) => token.id) },
              `${fighters.length} tokens join the combat.`,
            )
          }
        >
          Add every token with hit points
        </button>
      </div>

      {combat === null ? null : (
        <>
          <div className="flex flex-wrap gap-2">
            {missing.length > 0 ? (
              <button type="button" className={BUTTON} onClick={() => void rollMissing()}>
                Roll initiative for the {missing.length} without one
              </button>
            ) : null}
            {isStarted ? (
              <>
                <button
                  type="button"
                  className={BUTTON}
                  onClick={() => void act({ type: "previous" }, "Back to the previous turn.")}
                >
                  Previous turn
                </button>
                <button
                  type="button"
                  className={PRIMARY}
                  onClick={() => void act({ type: "next" }, "Next turn.")}
                >
                  Next turn
                </button>
              </>
            ) : (
              <button
                type="button"
                className={PRIMARY}
                disabled={order.length === 0}
                onClick={() => void act({ type: "start" }, "The combat starts: round 1.")}
              >
                Start the combat
              </button>
            )}
            <button
              type="button"
              className={BUTTON}
              onClick={() => void act({ type: "end" }, "The combat is over.")}
            >
              End the combat
            </button>
          </div>
          <CombatOrder combatants={order} details={details} />
        </>
      )}
    </section>
  );
}
