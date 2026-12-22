"use client";

import { TABLE_CONDITIONS, TABLE_EVENTS, type TableToken } from "@epiquest/schemas";
import { useId, useState } from "react";
import { conditionLabel } from "../labels";
import type { SendAction } from "./GmControls";
import { controlClasses } from "@/shared/components";

/** The GM puts a token under conditions or ends them; players see them on the map and in lists. */
export function ConditionToggles({
  token,
  campaignId,
  send,
}: {
  token: TableToken;
  campaignId: string;
  send: SendAction;
}) {
  const [feedback, setFeedback] = useState("");
  const [rounds, setRounds] = useState("");
  const roundsId = useId();
  const roundsLeft = (condition: string) =>
    token.conditionRounds.find((item) => item.condition === condition)?.rounds ?? null;
  const withRounds = (condition: string) => {
    const left = roundsLeft(condition);
    return left === null
      ? condition
      : `${condition} (${left} ${left === 1 ? "round" : "rounds"} left)`;
  };

  /** Rounds typed by the GM, or `null` for a condition that lasts until removed. */
  const duration =
    /^\d+$/.test(rounds) && Number(rounds) >= 1 ? Math.min(100, Number(rounds)) : null;

  async function toggle(condition: (typeof TABLE_CONDITIONS)[number], isActive: boolean) {
    const ack = await send(TABLE_EVENTS.setCondition, {
      campaignId,
      tokenId: token.id,
      condition,
      isActive,
      rounds: isActive && duration !== null ? duration : null,
    });
    const lasting =
      isActive && duration !== null
        ? ` for ${duration} ${duration === 1 ? "round" : "rounds"}`
        : "";
    setFeedback(
      ack.ok
        ? `${token.name} ${isActive ? "is" : "is no longer"} ${condition}${lasting}.`
        : `Refused: ${ack.error.message}`,
    );
  }

  return (
    <details className="w-full">
      <summary className="cursor-pointer">
        Conditions<span className="sr-only"> of {token.name}</span>
        {token.conditions.length === 0
          ? ""
          : `: ${token.conditions.map((condition) => conditionLabel(withRounds(condition))).join(", ")}`}
      </summary>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <label htmlFor={roundsId}>Lasts (rounds, empty until removed)</label>
        <input
          id={roundsId}
          type="number"
          min={1}
          max={100}
          inputMode="numeric"
          value={rounds}
          onChange={(event) => setRounds(event.target.value)}
          className={`w-20 ${controlClasses}`}
        />
      </div>
      <p className="text-sm text-parchment-300">
        A timed condition loses a round at the end of each of {token.name}&apos;s turns.
      </p>
      <fieldset className="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-3">
        <legend className="sr-only">Conditions of {token.name}</legend>
        {TABLE_CONDITIONS.map((condition) => (
          <label key={condition} className="flex items-center gap-2">
            <input
              type="checkbox"
              className="h-5 w-5 accent-gold-400"
              checked={token.conditions.includes(condition)}
              onChange={(event) => void toggle(condition, event.target.checked)}
            />
            {conditionLabel(condition)}
            {roundsLeft(condition) === null ? null : (
              <span className="text-sm text-parchment-300">({roundsLeft(condition)} left)</span>
            )}
          </label>
        ))}
      </fieldset>
      <p role="status" className="min-h-5 text-sm">
        {feedback}
      </p>
    </details>
  );
}
