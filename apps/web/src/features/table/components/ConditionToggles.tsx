"use client";

import { TABLE_CONDITIONS, TABLE_EVENTS, type TableToken } from "@epiquest/schemas";
import { useState } from "react";
import { conditionLabel } from "../labels";
import type { SendAction } from "./GmControls";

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

  async function toggle(condition: (typeof TABLE_CONDITIONS)[number], isActive: boolean) {
    const ack = await send(TABLE_EVENTS.setCondition, {
      campaignId,
      tokenId: token.id,
      condition,
      isActive,
    });
    setFeedback(
      ack.ok
        ? `${token.name} ${isActive ? "is" : "is no longer"} ${condition}.`
        : `Refused: ${ack.error.message}`,
    );
  }

  return (
    <details className="w-full">
      <summary className="cursor-pointer">
        Conditions <span className="sr-only">of {token.name}</span>
        {token.conditions.length === 0
          ? ""
          : `: ${token.conditions.map(conditionLabel).join(", ")}`}
      </summary>
      <fieldset className="mt-2 grid grid-cols-2 gap-1 sm:grid-cols-3">
        <legend className="sr-only">Conditions of {token.name}</legend>
        {TABLE_CONDITIONS.map((condition) => (
          <label key={condition} className="flex items-center gap-2">
            <input
              type="checkbox"
              className="h-5 w-5"
              checked={token.conditions.includes(condition)}
              onChange={(event) => void toggle(condition, event.target.checked)}
            />
            {conditionLabel(condition)}
          </label>
        ))}
      </fieldset>
      <p role="status" className="min-h-5 text-sm">
        {feedback}
      </p>
    </details>
  );
}
