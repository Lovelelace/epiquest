import type { ReactNode } from "react";

/** `gm` (gold) and `player` (ember) mark a role; `neutral` anything else. */
export type BadgeTone = "gm" | "player" | "neutral";

const TONES: Record<BadgeTone, string> = {
  gm: "bg-gold-400 text-ink",
  player: "bg-ember-700 text-parchment-100",
  neutral: "bg-tavern-700 text-parchment-200",
};

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: BadgeTone;
  children: ReactNode;
}): React.JSX.Element {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold tracking-wider uppercase ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

/** A member's initial in a disc. Decorative: the name is always written next to it. */
export function Avatar({ name, tone = "player" }: { name: string; tone?: "gm" | "player" }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-9 shrink-0 items-center justify-center rounded-full font-bold ${tone === "gm" ? "bg-gold-400 text-ink" : "bg-ember-700 text-parchment-100"}`}
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}
