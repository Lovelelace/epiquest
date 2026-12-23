import type { Coin, SpellSlotKind } from "@epiquest/rules";
import type { Character, CharacterRoll, RollVisibility } from "@epiquest/schemas";

export const VISIBILITY_LABELS: Record<RollVisibility, string> = {
  public: "Public",
  private: "Private (you and the GM)",
  hidden: "Hidden (only the GM sees the result)",
};

export const PROFICIENCY_MARKS = {
  none: "",
  proficient: " (proficient)",
  expertise: " (expertise)",
};

export const COIN_NAMES: Record<Coin, string> = {
  cp: "copper pieces (cp)",
  sp: "silver pieces (sp)",
  ep: "electrum pieces (ep)",
  gp: "gold pieces (gp)",
  pp: "platinum pieces (pp)",
};

export const ENCUMBRANCE_LABELS = {
  none: "not encumbered",
  encumbered: "encumbered (speed −10 feet)",
  "heavily-encumbered": "heavily encumbered (speed −20 feet)",
  overloaded: "overloaded (speed 5 feet)",
};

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

export interface SpellSlotCount {
  slot: SpellSlotKind;
  label: string;
  total: number;
  left: number;
}

/** The character's spell slots, one line per spell level, then those of Pact Magic. */
export function spellSlotCounts({ statistics, state }: Character): SpellSlotCount[] {
  if (!statistics.spellcasting) return [];
  const { slots, pact } = statistics.spellcasting.slots;
  const counts: SpellSlotCount[] = slots.map((total, index) => ({
    slot: index + 1,
    label: `Level ${index + 1}`,
    total,
    left: total - (state.spellSlotsUsed[index] ?? 0),
  }));
  if (pact) {
    counts.push({
      slot: "pact",
      label: `Pact Magic (level ${pact.slotLevel})`,
      total: pact.count,
      left: pact.count - state.pactSlotsUsed,
    });
  }
  return counts;
}
