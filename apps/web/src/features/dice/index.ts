/**
 * Dice roller, ready to drop into any view.
 *
 * - `DiceRoller`: the full roller (palette, 3D dice tray, result). It fills its parent.
 * - `DiceTray`, `DicePalette`, `RollResult`: the building blocks, to compose another layout.
 * - `palette` functions: turn a dice selection into an expression and into the tray's dice.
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
