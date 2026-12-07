"use client";

import { useId, useMemo } from "react";
import { DiceRoller } from "@/features/dice";
import { rollAsPlayer } from "../table-roll";
import type { SendAction } from "./GmControls";

/**
 * Lanceur de dés d'un joueur : le plateau 3D de `/des`, branché sur la table. Le joueur voit ses dés
 * rouler ; tout le monde reçoit le résultat dans le journal des jets.
 */
export function PlayerDiceRoller({ campaignId, send }: { campaignId: string; send: SendAction }) {
  const id = useId();
  const roll = useMemo(() => rollAsPlayer(send, campaignId), [send, campaignId]);
  return (
    <section aria-labelledby={`${id}-titre`} className="space-y-3">
      <h2 id={`${id}-titre`} className="text-xl font-semibold">
        Lancer les dés
      </h2>
      <p className="text-sm text-slate-700">
        Vos jets sont publics : le MJ et les autres joueurs voient leur résultat.
      </p>
      <div className="h-[680px] overflow-hidden rounded-2xl">
        <DiceRoller roll={roll} />
      </div>
    </section>
  );
}
