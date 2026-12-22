"use client";

import { useState } from "react";
import { StatBlock } from "@/features/bestiary";
import { getSrdEntry, type SrdEntry } from "@/shared/lib/srd";

/**
 * A monster token's stat block, folded: it is fetched from the SRD the first time the GM opens it.
 */
export function TokenStatBlock({ slug, name }: { slug: string; name: string }) {
  const [monster, setMonster] = useState<SrdEntry<"monsters"> | null>(null);
  const [error, setError] = useState(false);

  function onToggle(isOpen: boolean): void {
    if (!isOpen || monster !== null) return;
    setError(false);
    getSrdEntry("monsters", slug).then(setMonster, () => setError(true));
  }

  return (
    <details
      className="w-full rounded border border-tavern-700 bg-tavern-900 p-2"
      onToggle={(event) => onToggle(event.currentTarget.open)}
    >
      <summary className="cursor-pointer font-medium">
        Stat block <span className="sr-only">of {name}</span>
      </summary>
      {monster !== null ? (
        <div className="mt-2 text-sm">
          <StatBlock monster={monster} headingLevel={3} />
        </div>
      ) : (
        <p role="status" className="mt-2">
          {error
            ? "The stat block could not be loaded. Close and open it to try again."
            : "Loading…"}
        </p>
      )}
    </details>
  );
}
