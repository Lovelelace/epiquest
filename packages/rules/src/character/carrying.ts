/** Carrying capacity: Strength × 15 pounds. */
export const CARRYING_CAPACITY_PER_STRENGTH = 15;
/** Encumbrance variant rule: thresholds in pounds per point of Strength. */
export const ENCUMBERED_PER_STRENGTH = 5;
export const HEAVILY_ENCUMBERED_PER_STRENGTH = 10;
export const ENCUMBERED_SPEED_PENALTY = 10;
export const HEAVILY_ENCUMBERED_SPEED_PENALTY = 20;
/** Beyond carrying capacity, speed drops to 5 feet. */
export const OVERLOADED_SPEED = 5;

export type Encumbrance = "none" | "encumbered" | "heavily-encumbered" | "overloaded";

export interface CarryingStatus {
  weight: number;
  capacity: number;
  encumbrance: Encumbrance;
}

export function carryingCapacity(strength: number): number {
  return strength * CARRYING_CAPACITY_PER_STRENGTH;
}

/** Carried weight and encumbrance level (SRD variant rule). */
export function carryingStatus(strength: number, weight: number): CarryingStatus {
  if (!Number.isFinite(weight) || weight < 0) {
    throw new RangeError(`Invalid carried weight: ${weight} (expected: non-negative number)`);
  }
  const capacity = carryingCapacity(strength);
  let encumbrance: Encumbrance = "none";
  if (weight > capacity) encumbrance = "overloaded";
  else if (weight > strength * HEAVILY_ENCUMBERED_PER_STRENGTH) encumbrance = "heavily-encumbered";
  else if (weight > strength * ENCUMBERED_PER_STRENGTH) encumbrance = "encumbered";
  return { weight, capacity, encumbrance };
}
