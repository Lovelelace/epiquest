/** The palette's logic is shared with the mobile app: it lives in the rules engine. */
export {
  buildExpression,
  canAddDie,
  canUseAdvantage,
  effectiveMode,
  EMPTY_POOL,
  MAX_BONUS,
  MAX_TRAY_DICE,
  PALETTE_DICE,
  physicalKinds,
  physicalResults,
  plannedGroups,
} from "@epiquest/rules";
export type { DicePool, PaletteDie, PhysicalResult, PlannedGroup, RollMode } from "@epiquest/rules";
