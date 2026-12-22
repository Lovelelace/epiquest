import { physicalKinds } from "@epiquest/rules";
import { Alert, Button } from "../../../shared/components";
import type { DiceRollerState } from "../use-dice-roller";
import { DiceOdds } from "./DiceOdds";
import { DicePalette } from "./DicePalette";
import { DiceTray } from "./DiceTray";
import { RollSummary } from "./RollSummary";

/** The tray, the last result, the choice of dice and their odds. Goes with a `RollButton`. */
export function DiceRoller({ roller }: { roller: DiceRollerState }): React.JSX.Element {
  const { rolled, isBusy } = roller;
  return (
    <>
      {roller.failure ? <Alert tone="error" title={roller.failure} /> : null}
      <DiceTray
        kinds={physicalKinds(roller.planned)}
        isRolling={roller.isRolling}
        results={rolled?.results ?? null}
        onSettled={roller.settle}
      />
      <RollSummary roll={roller.isSettled ? (rolled?.roll ?? null) : null} />
      <DicePalette
        pool={roller.pool}
        bonus={roller.bonus}
        mode={roller.mode}
        disabled={isBusy}
        onPoolChange={roller.changePool}
        onBonusChange={roller.changeBonus}
        onModeChange={roller.changeMode}
      />
      <DiceOdds expression={roller.expression} />
    </>
  );
}

/** Rolls the dice chosen: kept in sight, at the bottom of the screen. */
export function RollButton({
  roller,
  onPress,
}: {
  roller: DiceRollerState;
  onPress: () => void;
}): React.JSX.Element {
  const { expression, isBusy } = roller;
  return (
    <Button
      label={isBusy ? "Rolling…" : expression === "" ? "Choose dice" : `Roll ${expression}`}
      disabled={expression === ""}
      busy={isBusy}
      onPress={onPress}
    />
  );
}
