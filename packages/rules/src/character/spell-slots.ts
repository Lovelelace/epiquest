import type { SpellcastingProgression } from "./types.js";

/** Spell slots of a full caster, by character level (index 0 = level 1). */
const FULL_CASTER_SLOTS: readonly (readonly number[])[] = [
  [2],
  [3],
  [4, 2],
  [4, 3],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

/** Pact Magic (warlock): number of slots and their level, by character level. */
const PACT_SLOTS: readonly { count: number; slotLevel: number }[] = [
  { count: 1, slotLevel: 1 },
  { count: 2, slotLevel: 1 },
  { count: 2, slotLevel: 2 },
  { count: 2, slotLevel: 2 },
  { count: 2, slotLevel: 3 },
  { count: 2, slotLevel: 3 },
  { count: 2, slotLevel: 4 },
  { count: 2, slotLevel: 4 },
  { count: 2, slotLevel: 5 },
  { count: 2, slotLevel: 5 },
  ...Array.from({ length: 6 }, () => ({ count: 3, slotLevel: 5 })),
  ...Array.from({ length: 4 }, () => ({ count: 4, slotLevel: 5 })),
];

export interface SpellSlots {
  /** Number of slots per spell level (index 0 = 1st-level spells). */
  slots: readonly number[];
  /** Pact slots, recovered on a short rest. */
  pact: { count: number; slotLevel: number } | null;
}

const NO_SLOTS: SpellSlots = { slots: [], pact: null };

function assertLevel(level: number): void {
  if (!Number.isInteger(level) || level < 1 || level > FULL_CASTER_SLOTS.length) {
    throw new RangeError(`Invalid level: ${level} (expected: integer from 1 to 20)`);
  }
}

/**
 * Spell slots according to the class progression. A half caster (paladin,
 * ranger) has none at level 1, then follows the full table at half its level,
 * rounded up.
 */
export function spellSlots(progression: SpellcastingProgression | null, level: number): SpellSlots {
  assertLevel(level);
  switch (progression) {
    case null:
      return NO_SLOTS;
    case "full":
      return { slots: FULL_CASTER_SLOTS[level - 1] ?? [], pact: null };
    case "half":
      return level === 1
        ? NO_SLOTS
        : { slots: FULL_CASTER_SLOTS[Math.ceil(level / 2) - 1] ?? [], pact: null };
    case "pact":
      return { slots: [], pact: PACT_SLOTS[level - 1] ?? null };
  }
}

/** Highest available spell level (0 if only cantrips or none). */
export function highestSpellLevel(slots: SpellSlots): number {
  return Math.max(slots.slots.length, slots.pact?.slotLevel ?? 0);
}
