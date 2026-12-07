"use client";

import type { TableRollVisibility } from "@epiquest/schemas";
import { useId, useMemo, useState } from "react";
import { DiceRoller } from "@/features/dice";
import { rollAtTable } from "../table-roll";
import type { SendAction } from "./GmControls";

/**
 * Lanceur de dés du MJ : le plateau 3D de `/des`, branché sur la table. Le MJ choisit si le jet est
 * public (diffusé aux joueurs) ou secret (gardé pour lui).
 */
export function GmDiceRoller({ campaignId, send }: { campaignId: string; send: SendAction }) {
  const id = useId();
  const [visibility, setVisibility] = useState<TableRollVisibility>("public");
  const roll = useMemo(
    () => rollAtTable(send, campaignId, visibility),
    [send, campaignId, visibility],
  );

  return (
    <section aria-labelledby={`${id}-titre`} className="space-y-3">
      <h2 id={`${id}-titre`} className="text-xl font-semibold">
        Lancer les dés
      </h2>
      <fieldset className="flex flex-wrap items-center gap-4">
        <legend className="sr-only">Visibilité du jet</legend>
        {(
          [
            ["public", "Public : les joueurs voient le résultat"],
            ["gm", "Secret : MJ seulement"],
          ] as const
        ).map(([value, label]) => (
          <label key={value} className="flex min-h-11 items-center gap-2">
            <input
              type="radio"
              name={`${id}-visibilite`}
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
