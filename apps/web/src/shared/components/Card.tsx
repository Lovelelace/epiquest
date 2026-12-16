import type { HTMLAttributes } from "react";

/**
 * - `default`: a parchment-lit card (a game, a form).
 * - `highlight`: the panel that matters most on the page (the invitation).
 * - `sunken`: secondary information.
 * - `dashed`: something set apart (the demo game, an empty state).
 * - `danger`: an area of irreversible actions.
 */
export type CardTone = "default" | "highlight" | "sunken" | "dashed" | "danger";

const TONES: Record<CardTone, string> = {
  default:
    "border border-tavern-600 bg-linear-to-b from-tavern-750 to-tavern-850 shadow-[0_10px_30px_rgb(0_0_0/0.35)]",
  highlight:
    "border border-gold-700 bg-linear-to-b from-tavern-700 to-tavern-850 shadow-[0_10px_30px_rgb(0_0_0/0.4)]",
  sunken: "border border-tavern-600 bg-tavern-900",
  dashed: "border border-dashed border-tavern-500",
  danger: "border border-danger-600 bg-danger-600/10",
};

/** Classes of a card, for a list item or a form that must keep its own element. */
export function cardClasses(tone: CardTone = "default"): string {
  return `rounded-xl p-5 ${TONES[tone]}`;
}

export function Card({
  tone,
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement> & { tone?: CardTone }): React.JSX.Element {
  return <div className={`${cardClasses(tone)} ${className}`} {...props} />;
}
