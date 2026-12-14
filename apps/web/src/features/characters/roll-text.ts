import type { CharacterRoll, RollVisibility } from "@epiquest/schemas";

export const VISIBILITY_LABELS: Record<RollVisibility, string> = {
  public: "Public",
  private: "Private (you and the GM)",
  hidden: "Hidden (only the GM sees the result)",
};

export function signed(value: number): string {
  return value >= 0 ? `+${value}` : `−${Math.abs(value)}`;
}

/**
 * Full sentence announced to screen readers and displayed after a roll. The detail comes from the
 * dice engine (`2d20kh1 [(4), 11] + 5 = 16`): discarded dice are shown in parentheses.
 */
export function describeRoll(roll: CharacterRoll): string {
  if (roll.total === null || roll.detail === null) {
    return `${roll.label}: hidden roll made, only the GM sees the result.`;
  }
  return `${roll.label}: ${roll.total} (${roll.detail}).`;
}
