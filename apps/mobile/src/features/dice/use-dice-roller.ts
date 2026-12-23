import {
  buildExpression,
  type DicePool,
  effectiveMode,
  EMPTY_POOL,
  paletteSetupFor,
  type PhysicalResult,
  physicalResults,
  plannedGroups,
  type RollMode,
} from "@epiquest/rules";
import type { DiceRoll } from "@epiquest/schemas";
import { useCallback, useState } from "react";
import { errorMessage } from "../../shared/api";

const ONE_D20: DicePool = { ...EMPTY_POOL, 20: 1 };

/** A roll answered by the server, and what each die of the tray shows. */
interface Rolled {
  roll: DiceRoll;
  results: PhysicalResult[];
}

/**
 * The dice chosen, and their roll by the server through `roll`: the dice tab and the game table
 * share it.
 */
export function useDiceRoller(roll: (expression: string) => Promise<DiceRoll>) {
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

  /** Any change of dice takes the last result off the tray. */
  function change<T>(set: (value: T) => void) {
    return (value: T) => {
      set(value);
      setRolled(null);
    };
  }

  /** Takes the last result off the tray. */
  const clear = useCallback(() => setRolled(null), []);

  /** Puts the dice of a past roll back in the tray. */
  const setUp = useCallback((past: string) => {
    const setup = paletteSetupFor(past);
    if (!setup) return;
    setPool(setup.pool);
    setBonus(setup.bonus);
    setMode(setup.mode);
    setRolled(null);
  }, []);

  async function launch() {
    setFailure("");
    setRolled(null);
    setIsSettled(false);
    setIsRolling(true);
    try {
      const answer = await roll(expression);
      setRolled({ roll: answer, results: physicalResults(planned, answer.groups) ?? [] });
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setIsRolling(false);
    }
  }

  return {
    pool,
    bonus,
    mode,
    planned,
    expression,
    rolled,
    failure,
    isRolling,
    isSettled,
    isBusy: isRolling || (rolled !== null && !isSettled),
    changePool: change(setPool),
    changeBonus: change(setBonus),
    changeMode: change(setMode),
    settle: () => setIsSettled(true),
    clear,
    setUp,
    launch,
  };
}

export type DiceRollerState = ReturnType<typeof useDiceRoller>;
