import type { RollMode } from "../combat/conditions.js";
import type { DiceGroupRoll } from "./evaluate.js";

/** A physical die. `pct` is the tens die (00 to 90) that goes with a d10 to make a d100. */
export type DieKind = 4 | 6 | 8 | 10 | 12 | 20 | "pct";

/** Text a die shows for a value: a d10 shows 0 for 10, a tens die shows 40 for 43. */
export function labelForValue(kind: DieKind, value: number): string {
  if (kind === "pct") return String(Math.floor((value % 100) / 10) * 10).padStart(2, "0");
  if (kind === 10) return String(value % 10);
  return String(value);
}

/** Dice offered by the palette. */
export const PALETTE_DICE = [4, 6, 8, 10, 12, 20, 100] as const;
export type PaletteDie = (typeof PALETTE_DICE)[number];

/** Number of dice of each kind placed in the tray. */
export type DicePool = Record<PaletteDie, number>;

export const EMPTY_POOL: DicePool = { 4: 0, 6: 0, 8: 0, 10: 0, 12: 0, 20: 0, 100: 0 };
/** Bonus from -30 to +30: enough for every 5e roll. */
export const MAX_BONUS = 30;
/** Maximum physical dice in the tray (a d100 counts as two). Beyond that, the tray overflows. */
export const MAX_TRAY_DICE = 24;

/** A dice group of the roll, in the order of the expression sent to the server. */
export interface PlannedGroup {
  count: number;
  sides: PaletteDie;
}

/** Advantage and disadvantage only apply to a single d20 (5e rule). */
export function canUseAdvantage(pool: DicePool): boolean {
  return pool[20] === 1;
}

export function effectiveMode(pool: DicePool, mode: RollMode): RollMode {
  return canUseAdvantage(pool) ? mode : "normal";
}

export function plannedGroups(pool: DicePool, mode: RollMode): PlannedGroup[] {
  const twoD20 = effectiveMode(pool, mode) !== "normal";
  return PALETTE_DICE.filter((sides) => pool[sides] > 0).map((sides) => ({
    sides,
    count: sides === 20 && twoD20 ? 2 : pool[sides],
  }));
}

/** Expression sent to the server, for example `2d20kh1 + 1d6 + 3`. Empty without dice. */
export function buildExpression(pool: DicePool, bonus: number, mode: RollMode): string {
  const chosen = effectiveMode(pool, mode);
  const parts = plannedGroups(pool, mode).map(({ count, sides }) => {
    if (sides === 20 && chosen !== "normal") return `2d20${chosen === "advantage" ? "kh1" : "kl1"}`;
    return `${count}d${sides}`;
  });
  if (parts.length === 0) return "";
  if (bonus === 0) return parts.join(" + ");
  return `${parts.join(" + ")} ${bonus > 0 ? "+" : "-"} ${Math.abs(bonus)}`;
}

/** Physical dice to throw: a d100 becomes two d10s (tens and units). */
export function physicalKinds(groups: readonly PlannedGroup[]): DieKind[] {
  return groups.flatMap(({ count, sides }) =>
    Array.from({ length: count }, (): DieKind[] => (sides === 100 ? ["pct", 10] : [sides])).flat(),
  );
}

export function canAddDie(pool: DicePool, die: PaletteDie, mode: RollMode): boolean {
  const next = { ...pool, [die]: pool[die] + 1 };
  return physicalKinds(plannedGroups(next, mode)).length <= MAX_TRAY_DICE;
}

/** What each physical die shows after the roll. */
export interface PhysicalResult {
  kind: DieKind;
  /** Text on the top face (or top vertex). */
  label: string;
  kept: boolean;
}

/**
 * Server results, die by die, in `physicalKinds` order. `null` if the groups don't match the
 * planned roll: the tray then shows no animation.
 */
export function physicalResults(
  planned: readonly PlannedGroup[],
  groups: readonly Pick<DiceGroupRoll, "sides" | "rolls" | "kept">[],
): PhysicalResult[] | null {
  if (planned.length !== groups.length) return null;
  const results: PhysicalResult[] = [];
  for (const [index, plan] of planned.entries()) {
    const group = groups[index]!;
    if (group.sides !== plan.sides || group.rolls.length !== plan.count) return null;
    group.rolls.forEach((value, i) => {
      const kept = group.kept[i] ?? true;
      if (plan.sides === 100) {
        results.push({ kind: "pct", label: labelForValue("pct", value), kept });
        results.push({ kind: 10, label: labelForValue(10, value), kept });
      } else {
        results.push({ kind: plan.sides, label: labelForValue(plan.sides, value), kept });
      }
    });
  }
  return results;
}
