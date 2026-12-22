import {
  buildExpression,
  type DicePool,
  effectiveMode,
  EMPTY_POOL,
  paletteSetupFor,
  physicalKinds,
  type PhysicalResult,
  physicalResults,
  plannedGroups,
  type RollMode,
} from "@epiquest/rules";
import type { DiceRoll } from "@epiquest/schemas";
import { useLocalSearchParams, useRouter } from "expo-router";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import type { ScrollView } from "react-native";
import { errorMessage } from "../../../shared/api";
import { Alert, Button, Screen, Title } from "../../../shared/components";
import { postDiceRoll } from "../api";
import { DiceOdds } from "../components/DiceOdds";
import { DicePalette } from "../components/DicePalette";
import { DiceTray } from "../components/DiceTray";
import { RollSummary } from "../components/RollSummary";

const ONE_D20: DicePool = { ...EMPTY_POOL, 20: 1 };

/** A roll answered by the server, and what each die of the tray shows. */
interface Rolled {
  roll: DiceRoll;
  results: PhysicalResult[];
}

/** Dice roller: the server rolls the values, the tray shows them. */
export default function DiceScreen(): React.JSX.Element {
  const router = useRouter();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [pool, setPool] = useState(ONE_D20);
  const [bonus, setBonus] = useState(0);
  const [chosenMode, setMode] = useState<RollMode>("normal");
  const [isRolling, setIsRolling] = useState(false);
  const [rolled, setRolled] = useState<Rolled | null>(null);
  const [isSettled, setIsSettled] = useState(false);
  const [failure, setFailure] = useState("");

  const mode = effectiveMode(pool, chosenMode);
  const planned = plannedGroups(pool, mode);
  const expression = buildExpression(pool, bonus, mode);
  const isBusy = isRolling || (rolled !== null && !isSettled);

  // "Roll again" in the history brings back here with the roll to rebuild.
  const { again, expression: past } = useLocalSearchParams<{
    again?: string;
    expression?: string;
  }>();
  useEffect(() => {
    const setup = past ? paletteSetupFor(past) : null;
    if (!setup) return;
    setPool(setup.pool);
    setBonus(setup.bonus);
    setMode(setup.mode);
    setRolled(null);
  }, [again, past]);

  /** Any change of dice takes the last result off the tray. */
  function change<T>(set: (value: T) => void) {
    return (value: T) => {
      set(value);
      setRolled(null);
    };
  }

  async function launch() {
    scroll.current?.scrollTo({ y: 0 });
    setFailure("");
    setRolled(null);
    setIsSettled(false);
    setIsRolling(true);
    try {
      const roll = await postDiceRoll({ expression });
      const results = physicalResults(planned, roll.groups);
      setRolled({ roll, results: results ?? [] });
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setIsRolling(false);
    }
  }

  return (
    <Screen
      scrollRef={scroll}
      footer={
        <Button
          label={isBusy ? "Rolling…" : expression === "" ? "Choose dice" : `Roll ${expression}`}
          disabled={expression === ""}
          busy={isBusy}
          onPress={() => void launch()}
        />
      }
    >
      <Title>Dice</Title>
      {failure ? <Alert tone="error" title={failure} /> : null}
      <DiceTray
        kinds={physicalKinds(planned)}
        isRolling={isRolling}
        results={rolled?.results ?? null}
        onSettled={() => setIsSettled(true)}
      />
      <RollSummary roll={isSettled ? (rolled?.roll ?? null) : null} />
      <DicePalette
        pool={pool}
        bonus={bonus}
        mode={mode}
        disabled={isBusy}
        onPoolChange={change(setPool)}
        onBonusChange={change(setBonus)}
        onModeChange={change(setMode)}
      />
      <DiceOdds expression={expression} />
      <Button
        label="Roll history"
        variant="secondary"
        disabled={isBusy}
        onPress={() => router.push("/dice-history")}
      />
    </Screen>
  );
}
