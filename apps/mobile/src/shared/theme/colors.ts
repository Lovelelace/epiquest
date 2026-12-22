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
  "gold-500": "#d99a35",
  "gold-700": "#8a5a1c",
  "ember-400": "#e07a45",
  ink: "#1d1209",
  "danger-300": "#ff9a85",
  "danger-600": "#a3402f",
  "success-300": "#9fd39a",
  /** The game table's map: light cells, dark edges, a color and a shape per kind of token. */
  "map-revealed": "#efe2c4",
  "map-line": "#b9a27c",
  "token-character": "#bfdcf0",
  "token-character-edge": "#1d4d6b",
  "token-creature": "#f0c2b8",
  "token-creature-edge": "#7a2416",
  "token-object": "#ead9a8",
  "token-object-edge": "#5a4430",
  "health-high": "#3f8f4a",
  "health-mid": "#d99a35",
  "health-low": "#b3372a",
  "area-1": "#f97316",
  "area-2": "#8b5cf6",
  "area-3": "#0ea5e9",
  "area-4": "#e11d48",
  "area-5": "#16a34a",
} as const;

/** The dice tray: the wood and the felt of the web's 3D tray, which has no token for them. */
export const trayColors = { wood: "#6b4423", felt: "#0b5738" } as const;
