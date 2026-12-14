import type { CharacterRoll } from "@epiquest/schemas";

/** Possible recipients of a roll. The GM will come with campaigns. */
export type RollViewer = "owner" | "game-master" | "other-player";

/**
 * The only function that decides what a recipient sees of a roll (SEC-09):
 * - public: everyone sees everything;
 * - private: the player and the GM see everything, other players do not receive it;
 * - hidden: only the GM sees the result; the player knows a roll happened, without dice,
 *   detail or total.
 * Returns `null` when the roll must not be sent at all.
 */
export function rollForViewer(roll: CharacterRoll, viewer: RollViewer): CharacterRoll | null {
  if (roll.visibility === "public" || viewer === "game-master") return roll;
  if (viewer === "other-player") return null;
  if (roll.visibility === "private") return roll;
  return { ...roll, groups: [], detail: null, total: null };
}
