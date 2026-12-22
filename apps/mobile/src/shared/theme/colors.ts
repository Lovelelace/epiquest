/**
 * Colors of the "tavern" style, the same as the web app's tokens (ARCH-18): `colors.test.ts`
 * fails if one of them differs from `apps/web/src/app/globals.css`. Screens use these names,
 * never a color of their own.
 */
export const colors = {
  /** Grounds, darkest first. */
  "tavern-night": "#0a0704",
  "tavern-950": "#120e0a",
  "tavern-900": "#1a130c",
  "tavern-850": "#1d150d",
  "tavern-800": "#241a10",
  "tavern-750": "#2b2014",
  "tavern-600": "#5a4430",
  /** Text on the dark grounds, brightest first. */
  "parchment-50": "#f8ecd6",
  "parchment-100": "#f3e6cf",
  "parchment-200": "#e6d5b8",
  "parchment-300": "#d8c8ad",
  "parchment-400": "#bfae90",
  /** Main actions and links; `ink` is the text drawn on gold. */
  "gold-300": "#ffd58a",
  "gold-400": "#f0b85a",
  "gold-700": "#8a5a1c",
  ink: "#1d1209",
  "danger-300": "#ff9a85",
  "danger-600": "#a3402f",
  "success-300": "#9fd39a",
} as const;

/** The dice tray: the wood and the felt of the web's 3D tray, which has no token for them. */
export const trayColors = { wood: "#6b4423", felt: "#0b5738" } as const;
