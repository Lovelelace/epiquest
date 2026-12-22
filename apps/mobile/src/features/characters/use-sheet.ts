import { describeRoll } from "@epiquest/character-guide";
import type {
  Character,
  CharacterAction,
  CharacterRoll,
  CharacterRollRequest,
  D20Mode,
  RollVisibility,
} from "@epiquest/schemas";
import { useCallback, useState } from "react";
import { errorMessage } from "../../shared/api";
import type { AlertTone } from "../../shared/components";
import { useFresh } from "../../shared/use-fresh";
import { actOnCharacter, getCharacter, getRecentRolls, rollFromSheet } from "./api";

const SHOWN_ROLLS = 20;

/** What the last roll or the last change gave. */
export interface SheetResult {
  tone: AlertTone;
  title: string;
}

/**
 * A character's sheet in play. Every roll and every change is made by the server, with the rules
 * engine (SEC-02): this keeps what it answers.
 */
export function useSheet(id: string) {
  // Read again when the screen comes back: after a level-up, or a change made on the website.
  const { data: read, error, refresh } = useFresh(useCallback(() => getCharacter(id), [id]));
  const past = useFresh(useCallback(() => getRecentRolls(id), [id]));
  const [changed, setChanged] = useState<Character | null>(null);
  const [newRolls, setNewRolls] = useState<CharacterRoll[]>([]);
  const [mode, setMode] = useState<D20Mode>("normal");
  const [visibility, setVisibility] = useState<RollVisibility>("public");
  const [result, setResult] = useState<SheetResult | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const newIds = new Set(newRolls.map((roll) => roll.id));
  const pastRolls = (past.data ?? []).filter((roll) => !newIds.has(roll.id));

  /** Runs one request at a time. Tells whether it worked. */
  async function run(request: () => Promise<SheetResult>): Promise<boolean> {
    setIsBusy(true);
    setResult(null);
    try {
      setResult(await request());
      return true;
    } catch (reason) {
      setResult({ tone: "error", title: errorMessage(reason) });
      return false;
    } finally {
      setIsBusy(false);
    }
  }

  return {
    character: latest(read, changed),
    error,
    refresh,
    rolls: [...newRolls, ...pastRolls].slice(0, SHOWN_ROLLS),
    mode,
    setMode,
    visibility,
    setVisibility,
    result,
    say: setResult,
    isBusy,
    act: (action: CharacterAction, done: string) =>
      run(async () => {
        setChanged(await actOnCharacter(id, action));
        return { tone: "success", title: done };
      }),
    roll: (request: Pick<CharacterRollRequest, "kind" | "key">) =>
      run(async () => {
        const isD20 = request.kind !== "damage";
        const roll = await rollFromSheet(id, {
          ...request,
          visibility,
          mode: isD20 ? mode : "normal",
        });
        // Advantage is for a single roll: the next one is normal again.
        if (isD20) setMode("normal");
        setNewRolls((rolls) => [roll, ...rolls]);
        return { tone: "info", title: describeRoll(roll) };
      }),
  };
}

export type SheetState = ReturnType<typeof useSheet>;

/** Of the two, the one the server saved last. */
function latest(read: Character | null, changed: Character | null): Character | null {
  if (!read || !changed) return read ?? changed;
  return Date.parse(changed.updatedAt) >= Date.parse(read.updatedAt) ? changed : read;
}

/** What each tab of the sheet receives. */
export interface SheetTabProps {
  character: Character;
  sheet: SheetState;
}
