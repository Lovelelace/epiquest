import type {
  AttackMessage,
  AttackOutcome,
  TableRoll,
  TableRollAuthor,
  TableState,
} from "@epiquest/schemas";
import {
  attackReasons,
  combineRollModes,
  gridDistance,
  FEET_PER_CELL,
  isAutomaticCritical,
} from "@epiquest/rules";
import type { DiceOutcome, DiceRollResult } from "./dice-roller.js";
import { appendRoll, setHitPoints, type ActionResult } from "./table-actions.js";

/** What resolving an attack needs besides the state: dice, ids, the author and the clock. */
export interface AttackContext {
  roll: (expression: string) => DiceRollResult;
  newId: () => string;
  author: TableRollAuthor;
  now: () => string;
}

const D20 = { normal: "1d20", advantage: "2d20kh1", disadvantage: "2d20kl1" } as const;

/**
 * One token attacks another (5e rules): the d20 plus the attack bonus against the target's Armor
 * Class. A natural 20 always hits and doubles the damage dice; a natural 1 always misses. On a hit
 * the damage is rolled, and taken from the target's hit points if asked. Both rolls go to the roll
 * log, secret when the attacker or the target is hidden from players (SEC-08).
 */
export function resolveAttack(
  state: TableState,
  message: AttackMessage,
  context: AttackContext,
): ActionResult & { outcome?: AttackOutcome } {
  const attacker = state.tokens.find((token) => token.id === message.attackerId);
  const target = state.tokens.find((token) => token.id === message.targetId);
  if (attacker === undefined || target === undefined) return { ok: false, code: "TOKEN_NOT_FOUND" };
  const attack = attacker.attacks[message.attackIndex];
  if (attack === undefined) return { ok: false, code: "NO_SUCH_ATTACK" };

  // The conditions of both creatures add advantage or disadvantage to the GM's choice.
  const distanceFeet = gridDistance(attacker.position, target.position) * FEET_PER_CELL;
  const reasons = attackReasons(attacker.conditions, target.conditions, distanceFeet);
  const mode = combineRollModes(message.mode, reasons);
  const attackDice = context.roll(withBonus(D20[mode], attack.attackBonus));
  if (!attackDice.ok) {
    return { ok: false, code: "INVALID_DICE_NOTATION", message: attackDice.message };
  }
  const natural = naturalD20(attackDice.outcome);
  const armorClass = target.armorClass;
  const isHit =
    natural === 20
      ? true
      : natural === 1
        ? false
        : armorClass === null
          ? null
          : attackDice.outcome.total >= armorClass;
  // A hit on a paralyzed or unconscious creature from within 5 feet is critical.
  const isCritical =
    natural === 20 || (isHit === true && isAutomaticCritical(target.conditions, distanceFeet));

  const visibility =
    attacker.isVisibleToPlayers && target.isVisibleToPlayers ? message.visibility : "gm";
  const verdict = isCritical
    ? "critical hit"
    : isHit === true
      ? "hit"
      : isHit === false
        ? "miss"
        : "Armor Class unknown";
  const attackRoll = record(
    context,
    attackDice.outcome,
    `${attacker.name} attacks ${target.name}: ${attack.name}${modeNote(mode)} (${verdict})`,
    visibility,
  );
  let state2 = ok(appendRoll(state, attackRoll));

  let damageRoll: TableRoll | null = null;
  let damageApplied: number | null = null;
  if (isHit !== false) {
    const damageDice = context.roll(isCritical ? doubleDice(attack.damage) : attack.damage);
    if (!damageDice.ok) {
      return { ok: false, code: "INVALID_DICE_NOTATION", message: damageDice.message };
    }
    const type = attack.damageType === "" ? "" : ` ${attack.damageType}`;
    damageRoll = record(
      context,
      damageDice.outcome,
      `Damage to ${target.name}: ${attack.name}${type}${isCritical ? " (critical)" : ""}`,
      visibility,
    );
    state2 = ok(appendRoll(state2, damageRoll));
    if (message.applyDamage && isHit === true && target.hitPoints !== null) {
      const damage = Math.max(0, damageDice.outcome.total);
      const current = Math.max(0, target.hitPoints.current - damage);
      damageApplied = target.hitPoints.current - current;
      state2 = ok(setHitPoints(state2, target.id, current));
    }
  }

  return {
    ok: true,
    state: { ...state2, revision: state.revision + 1 },
    outcome: {
      isHit,
      isCritical,
      mode,
      reasons: reasons.map((item) => `${item.effect}: ${item.reason}`),
      attackRoll,
      damageRoll,
      damageApplied,
      targetArmorClass: armorClass,
    },
  };
}

/** ", with advantage" in the roll log, nothing for a normal roll. */
export function modeNote(mode: "normal" | "advantage" | "disadvantage"): string {
  return mode === "normal" ? "" : `, with ${mode}`;
}

/** `1d20 + 5`, `2d20kh1 - 1`. */
function withBonus(dice: string, bonus: number): string {
  return bonus === 0 ? dice : `${dice} ${bonus < 0 ? "-" : "+"} ${Math.abs(bonus)}`;
}

/** The d20 that counts: the kept die of the first group. */
function naturalD20(outcome: DiceOutcome): number {
  const group = outcome.groups[0];
  if (group === undefined) return 0;
  return group.rolls.find((_, index) => group.kept[index] === true) ?? group.rolls[0] ?? 0;
}

/** A critical hit rolls every damage die twice: `2d6 + 3` becomes `4d6 + 3`. */
export function doubleDice(expression: string): string {
  return expression.replace(/(\d*)d(\d+)/gi, (_, count: string, sides: string) => {
    const dice = count === "" ? 1 : Number(count);
    return `${dice * 2}d${sides}`;
  });
}

function record(
  context: AttackContext,
  outcome: DiceOutcome,
  label: string,
  visibility: TableRoll["visibility"],
): TableRoll {
  return {
    id: context.newId(),
    label: label.slice(0, 120),
    visibility,
    author: context.author,
    rolledAt: context.now(),
    ...outcome,
  };
}

function ok(result: ActionResult): TableState {
  if (!result.ok) throw new Error(`Unexpected refusal: ${result.code}`);
  return result.state;
}
