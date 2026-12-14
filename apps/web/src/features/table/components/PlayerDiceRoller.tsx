"use client";

import { useId, useMemo } from "react";
import { DiceRoller } from "@/features/dice";
import { rollAsPlayer } from "../table-roll";
import type { SendAction } from "./GmControls";

/**
 * A player's dice roller: the 3D tray from `/dice`, wired to the table. The player sees their dice
 * roll; everyone receives the result in the roll log.
 */
export function PlayerDiceRoller({ campaignId, send }: { campaignId: string; send: SendAction }) {
  const id = useId();
  const roll = useMemo(() => rollAsPlayer(send, campaignId), [send, campaignId]);
  return (
    <section aria-labelledby={`${id}-title`} className="space-y-3">
      <h2 id={`${id}-title`} className="text-xl font-semibold">
        Roll the dice
      </h2>
      <p className="text-sm text-slate-700">
        Your rolls are public: the GM and the other players see their result.
      </p>
      <div className="h-[680px] overflow-hidden rounded-2xl">
        <DiceRoller roll={roll} />
      </div>
    </section>
  );
}
