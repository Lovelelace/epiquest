"use client";

import type { TableRollVisibility } from "@epiquest/schemas";
import { useId, useMemo, useState } from "react";
import { DiceRoller } from "@/features/dice";
import { rollAtTable } from "../table-roll";
import type { SendAction } from "./GmControls";

/**
 * GM dice roller: the 3D tray from `/dice`, wired to the table. The GM chooses whether the roll is
 * public (broadcast to players) or secret (kept to themselves).
 */
export function GmDiceRoller({ campaignId, send }: { campaignId: string; send: SendAction }) {
  const id = useId();
  const [visibility, setVisibility] = useState<TableRollVisibility>("public");
  const roll = useMemo(
    () => rollAtTable(send, campaignId, visibility),
    [send, campaignId, visibility],
  );

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-3">
      <h2 id={`${id}-title`} className="text-xl font-semibold">
        Roll the dice
      </h2>
      <fieldset className="flex flex-wrap items-center gap-4">
        <legend className="sr-only">Roll visibility</legend>
        {(
          [
            ["public", "Public: players see the result"],
            ["gm", "Secret: GM only"],
          ] as const
        ).map(([value, label]) => (
          <label key={value} className="flex min-h-11 items-center gap-2">
            <input
              type="radio"
              name={`${id}-visibility`}
              value={value}
              checked={visibility === value}
              onChange={() => setVisibility(value)}
              className="h-5 w-5"
            />
            {label}
          </label>
        ))}
      </fieldset>
      <div className="h-[680px] overflow-hidden rounded-2xl">
        <DiceRoller roll={roll} />
      </div>
    </section>
  );
}
