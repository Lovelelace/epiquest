/**
 * What the SRD conditions change to attacks and saving throws (SRD 5.1, appendix A). The table
 * applies these on its own; the GM can still force advantage or disadvantage on top.
 */

export type ConditionName =
  | "blinded"
  | "charmed"
  | "deafened"
  | "exhaustion"
  | "frightened"
  | "grappled"
  | "incapacitated"
  | "invisible"
  | "paralyzed"
  | "petrified"
  | "poisoned"
  | "prone"
  | "restrained"
  | "stunned"
  | "unconscious";

export type RollMode = "normal" | "advantage" | "disadvantage";
export type SaveAbility = "str" | "dex" | "con" | "int" | "wis" | "cha";

/** One reason a roll has advantage or disadvantage, worded for the roll log. */
export interface RollReason {
  effect: "advantage" | "disadvantage";
  reason: string;
}

/** Conditions of an attacker that give disadvantage on its attack rolls. */
const ATTACKER_DISADVANTAGE: readonly ConditionName[] = [
  "blinded",
  "frightened",
  "poisoned",
  "prone",
  "restrained",
];

/** Conditions of a target that give advantage to attacks against it. */
const TARGET_ADVANTAGE: readonly ConditionName[] = [
  "blinded",
  "paralyzed",
  "petrified",
  "restrained",
  "stunned",
  "unconscious",
];

/** A target that fails Strength and Dexterity saves on its own. */
const FAILS_STR_DEX_SAVES: readonly ConditionName[] = [
  "paralyzed",
  "petrified",
  "stunned",
  "unconscious",
];

/** Conditions that make a hit from within 5 feet a critical hit. */
const CRITICAL_WITHIN_5_FEET: readonly ConditionName[] = ["paralyzed", "unconscious"];

/** Advantage and disadvantage of an attack roll, from both creatures' conditions. */
export function attackReasons(
  attacker: readonly ConditionName[],
  target: readonly ConditionName[],
  distanceFeet: number,
): RollReason[] {
  const reasons: RollReason[] = [];
  for (const condition of ATTACKER_DISADVANTAGE) {
    if (attacker.includes(condition)) {
      reasons.push({ effect: "disadvantage", reason: `attacker ${condition}` });
    }
  }
  if (attacker.includes("invisible"))
    reasons.push({ effect: "advantage", reason: "attacker invisible" });
  for (const condition of TARGET_ADVANTAGE) {
    if (target.includes(condition))
      reasons.push({ effect: "advantage", reason: `target ${condition}` });
  }
  if (target.includes("invisible"))
    reasons.push({ effect: "disadvantage", reason: "target invisible" });
  if (target.includes("prone")) {
    reasons.push(
      distanceFeet <= 5
        ? { effect: "advantage", reason: "target prone, within 5 ft" }
        : { effect: "disadvantage", reason: "target prone, at range" },
    );
  }
  return reasons;
}

/**
 * The mode of the roll: with at least one advantage and one disadvantage, neither applies,
 * however many of each (SRD "Advantage and Disadvantage").
 */
export function combineRollModes(asked: RollMode, reasons: readonly RollReason[]): RollMode {
  const hasAdvantage = asked === "advantage" || reasons.some((item) => item.effect === "advantage");
  const hasDisadvantage =
    asked === "disadvantage" || reasons.some((item) => item.effect === "disadvantage");
  if (hasAdvantage === hasDisadvantage) return "normal";
  return hasAdvantage ? "advantage" : "disadvantage";
}

/** A hit on a paralyzed or unconscious creature from within 5 feet is a critical hit. */
export function isAutomaticCritical(
  target: readonly ConditionName[],
  distanceFeet: number,
): boolean {
  return (
    distanceFeet <= 5 && CRITICAL_WITHIN_5_FEET.some((condition) => target.includes(condition))
  );
}

/** What a creature's conditions do to one of its saving throws. */
export type SaveEffect =
  { type: "fail"; reason: string } | { type: "roll"; mode: RollMode; reasons: RollReason[] };

export function saveEffect(conditions: readonly ConditionName[], ability: SaveAbility): SaveEffect {
  if (ability === "str" || ability === "dex") {
    const failing = FAILS_STR_DEX_SAVES.find((condition) => conditions.includes(condition));
    if (failing !== undefined) return { type: "fail", reason: failing };
  }
  const reasons: RollReason[] =
    ability === "dex" && conditions.includes("restrained")
      ? [{ effect: "disadvantage", reason: "restrained" }]
      : [];
  return { type: "roll", mode: combineRollModes("normal", reasons), reasons };
}

/**
 * Conditions that leave a creature no movement at all (SRD 5.1, appendix A): speed 0 (grappled,
 * restrained) or "can't move" (paralyzed, petrified, stunned, unconscious). Incapacitated alone
 * still lets it move; prone only makes it crawl; exhaustion has no level at the table, so its
 * speed 0 at level 5 is left to the GM.
 */
export const IMMOBILIZING_CONDITIONS: readonly ConditionName[] = [
  "grappled",
  "restrained",
  "paralyzed",
  "petrified",
  "stunned",
  "unconscious",
];

/**
 * Why a creature cannot move at all, or `null` if it can: the first immobilizing condition it has,
 * or `"0 hit points"` (a creature at 0 HP is unconscious or dead).
 */
export function immobilizedBy(
  conditions: readonly ConditionName[],
  currentHitPoints: number | null,
): ConditionName | "0 hit points" | null {
  const condition = IMMOBILIZING_CONDITIONS.find((name) => conditions.includes(name));
  if (condition !== undefined) return condition;
  return currentHitPoints === 0 ? "0 hit points" : null;
}
