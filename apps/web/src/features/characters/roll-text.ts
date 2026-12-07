import type { CharacterRoll, RollVisibility } from "@epiquest/schemas";

export const VISIBILITY_LABELS: Record<RollVisibility, string> = {
  public: "Public",
  private: "Privé (vous et le MJ)",
  hidden: "Caché (le MJ seul voit le résultat)",
};

export function signed(value: number): string {
  return value >= 0 ? `+${value}` : `−${Math.abs(value)}`;
}

/**
 * Phrase complète annoncée aux lecteurs d'écran et affichée après un jet. Le détail vient du
 * moteur de dés (`2d20kh1 [(4), 11] + 5 = 16`) : les dés écartés y sont entre parenthèses.
 */
export function describeRoll(roll: CharacterRoll): string {
  if (roll.total === null || roll.detail === null) {
    return `${roll.label} : jet caché lancé, seul le MJ voit le résultat.`;
  }
  return `${roll.label} : ${roll.total} (${roll.detail}).`;
}
