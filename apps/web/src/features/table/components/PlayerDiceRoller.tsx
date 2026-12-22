"use client";

import { useId, type Ref } from "react";
import { TrayToggle } from "./GmDiceRoller";

export const PLAYER_ROLL_NOTE =
  "Your rolls are public: the GM and the other players see their result.";

/** A player's rolls, in the sidebar: opens the 3D dice tray over the map. */
export function PlayerDiceRoller({
  isTrayOpen,
  onToggleTray,
  toggleRef,
}: {
  isTrayOpen: boolean;
  onToggleTray: () => void;
  toggleRef: Ref<HTMLButtonElement>;
}) {
  const id = useId();
  return (
    <section aria-labelledby={`${id}-title`} className="space-y-3">
      <h2 id={`${id}-title`} className="font-display text-lg font-bold text-parchment-50">
        Roll the dice
      </h2>
      <p className="text-sm text-parchment-300">{PLAYER_ROLL_NOTE}</p>
      <TrayToggle isOpen={isTrayOpen} onToggle={onToggleTray} toggleRef={toggleRef} />
    </section>
  );
}
