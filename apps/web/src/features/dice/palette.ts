import type { DiceGroupRoll } from "@epiquest/schemas";
import { labelForValue, type DieKind } from "./tray/polyhedra";

/** Dés proposés par la palette. */
export const PALETTE_DICE = [4, 6, 8, 10, 12, 20, 100] as const;
export type PaletteDie = (typeof PALETTE_DICE)[number];

/** Nombre de dés de chaque sorte posés sur le plateau. */
export type DicePool = Record<PaletteDie, number>;

export type RollMode = "normal" | "advantage" | "disadvantage";

export const EMPTY_POOL: DicePool = { 4: 0, 6: 0, 8: 0, 10: 0, 12: 0, 20: 0, 100: 0 };
/** Bonus de -30 à +30 : assez pour tous les jets de 5e. */
export const MAX_BONUS = 30;
/** Dés physiques sur le plateau au plus (un d100 en compte deux). Au-delà, le plateau déborde. */
export const MAX_TRAY_DICE = 24;

/** Groupe de dés du jet, dans l'ordre de l'expression envoyée au serveur. */
export interface PlannedGroup {
  count: number;
  sides: PaletteDie;
}

/** Avantage et désavantage ne valent que pour un seul d20 (règle 5e). */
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

/** Expression envoyée au serveur, par exemple `2d20kh1 + 1d6 + 3`. Vide sans dé. */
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

/** Dés physiques à lancer : un d100 devient deux d10 (dizaines et unités). */
export function physicalKinds(groups: readonly PlannedGroup[]): DieKind[] {
  return groups.flatMap(({ count, sides }) =>
    Array.from({ length: count }, (): DieKind[] => (sides === 100 ? ["pct", 10] : [sides])).flat(),
  );
}

export function canAddDie(pool: DicePool, die: PaletteDie, mode: RollMode): boolean {
  const next = { ...pool, [die]: pool[die] + 1 };
  return physicalKinds(plannedGroups(next, mode)).length <= MAX_TRAY_DICE;
}

/** Ce que montre chaque dé physique après le jet. */
export interface PhysicalResult {
  kind: DieKind;
  /** Texte de la face (ou du sommet) du haut. */
  label: string;
  kept: boolean;
}

/**
 * Résultats du serveur, dé par dé, dans l'ordre de `physicalKinds`. `null` si les groupes ne
 * correspondent pas au jet prévu : le plateau ne montre alors pas d'animation.
 */
export function physicalResults(
  planned: readonly PlannedGroup[],
  groups: readonly DiceGroupRoll[],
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
