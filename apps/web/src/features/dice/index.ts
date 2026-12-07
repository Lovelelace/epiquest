/**
 * Lanceur de dés, prêt à poser dans n'importe quelle vue.
 *
 * - `DiceRoller` : le lanceur complet (palette, plateau 3D, résultat). Il remplit son parent.
 * - `DiceTray`, `DicePalette`, `RollResult` : les briques, pour composer une autre mise en page.
 * - Fonctions de `palette` : passer d'une sélection de dés à une expression et aux dés du plateau.
 */
export { getDiceRolls, postDiceRoll, RollRefusedError } from "./api";
export type { DiceHistoryQuery } from "./api";
export { DiceHistory, HISTORY_PAGE_SIZE } from "./components/DiceHistory";
export type { DiceHistoryProps } from "./components/DiceHistory";
export { paletteSetupFor } from "./history";
export type { PaletteSetup } from "./history";
export { DiceOdds } from "./components/DiceOdds";
export type { DiceOddsProps } from "./components/DiceOdds";
export { DicePalette } from "./components/DicePalette";
export type { DicePaletteProps } from "./components/DicePalette";
export { DiceRoller } from "./components/DiceRoller";
export type { DiceRollerProps } from "./components/DiceRoller";
export { DiceTray } from "./components/DiceTray";
export type { DiceTrayHandle, DiceTrayProps } from "./components/DiceTray";
export { RollResult } from "./components/RollResult";
export {
  EMPTY_POOL,
  MAX_BONUS,
  MAX_TRAY_DICE,
  PALETTE_DICE,
  buildExpression,
  canAddDie,
  canUseAdvantage,
  effectiveMode,
  physicalKinds,
  physicalResults,
  plannedGroups,
} from "./palette";
export type { DicePool, PaletteDie, PhysicalResult, PlannedGroup, RollMode } from "./palette";
export type { DieKind } from "./tray/polyhedra";
