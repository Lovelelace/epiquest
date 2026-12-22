"use client";

import type { TableRollVisibility } from "@epiquest/schemas";
import { useId, type Ref } from "react";
import { buttonClasses } from "@/shared/components";

export const VISIBILITY_NOTES: Record<TableRollVisibility, string> = {
  public: "Public: players see the result",
  gm: "Secret: GM only",
};

/**
 * GM rolls, in the sidebar: the GM chooses whether the roll is public (broadcast to players) or
 * secret (kept to themselves), then opens the 3D dice tray over the map.
 */
export function GmDiceRoller({
  visibility,
  onVisibilityChange,
  isTrayOpen,
  onToggleTray,
  toggleRef,
}: {
  visibility: TableRollVisibility;
  onVisibilityChange: (visibility: TableRollVisibility) => void;
  isTrayOpen: boolean;
  onToggleTray: () => void;
  /** The toggle gets focus back when the tray closes. */
  toggleRef: Ref<HTMLButtonElement>;
}) {
  const id = useId();
  return (
    <section aria-labelledby={`${id}-title`} className="space-y-3">
      <h2 id={`${id}-title`} className="font-display text-lg font-bold text-parchment-50">
        Roll the dice
      </h2>
      <fieldset className="flex flex-wrap items-center gap-x-4">
        <legend className="sr-only">Roll visibility</legend>
        {(["public", "gm"] as const).map((value) => (
          <label key={value} className="flex min-h-11 items-center gap-2">
            <input
              type="radio"
              name={`${id}-visibility`}
              value={value}
              checked={visibility === value}
              onChange={() => onVisibilityChange(value)}
              className="h-5 w-5 accent-gold-400"
            />
            {VISIBILITY_NOTES[value]}
          </label>
        ))}
      </fieldset>
      <TrayToggle isOpen={isTrayOpen} onToggle={onToggleTray} toggleRef={toggleRef} />
    </section>
  );
}

/** Opens or closes the dice tray laid over the map. */
export function TrayToggle({
  isOpen,
  onToggle,
  toggleRef,
}: {
  isOpen: boolean;
  onToggle: () => void;
  toggleRef: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={toggleRef}
      type="button"
      aria-expanded={isOpen}
      onClick={onToggle}
      className={buttonClasses("primary")}
    >
      {isOpen ? "Close the dice tray" : "Open the dice tray"}
    </button>
  );
}
