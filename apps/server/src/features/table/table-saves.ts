import { saveEffect } from "@epiquest/rules";
import { modeNote } from "./table-attacks.js";
import type { Ability } from "@epiquest/rules";
import type {
  SaveMessage,
  SaveOutcome,
  SaveResult,
  TableRoll,
  TableState,
} from "@epiquest/schemas";
import type { AttackContext } from "./table-attacks.js";
import { appendRoll, setHitPoints, type ActionResult } from "./table-actions.js";

export const ABILITY_NAMES: Record<Ability, string> = {
  str: "Strength",
  dex: "Dexterity",
  con: "Constitution",
  int: "Intelligence",
  wis: "Wisdom",
  cha: "Charisma",
};

/**
 * A group saving throw (5e rules): each token rolls a d20 plus its saving throw bonus against
 * the DC, and succeeds on a total equal or higher. The damage is rolled once for every token: full
 * on a failure, halved (rounded down) or none on a success, taken from the hit points if asked.
 * A token's roll is secret when it is hidden from players (SEC-08). An unknown bonus counts as +0.
 */
export function resolveSave(
  state: TableState,
  message: SaveMessage,
  context: AttackContext,
): ActionResult & { outcome?: SaveOutcome } {
  const tokens = message.tokenIds.map((id) => state.tokens.find((token) => token.id === id));
  if (tokens.some((token) => token === undefined)) return { ok: false, code: "TOKEN_NOT_FOUND" };

  let next = state;
  let damageRoll: TableRoll | null = null;
  if (message.damage !== null) {
    const dice = context.roll(message.damage);
    if (!dice.ok) return { ok: false, code: "INVALID_DICE_NOTATION", message: dice.message };
    const type = message.damageType === "" ? "" : ` (${message.damageType})`;
    damageRoll = {
      id: context.newId(),
      label: `${message.label}: damage${type}`.slice(0, 120),
      visibility: message.visibility,
      author: context.author,
      rolledAt: context.now(),
      ...dice.outcome,
    };
    next = ok(appendRoll(next, damageRoll));
  }

  const ability = ABILITY_NAMES[message.ability];
  const results: SaveResult[] = [];
  for (const token of tokens as NonNullable<(typeof tokens)[number]>[]) {
    const bonus = token.saves?.[message.ability] ?? 0;
    const effect = saveEffect(token.conditions, message.ability);
    const mode = effect.type === "roll" ? effect.mode : "normal";
    const d20 = mode === "advantage" ? "2d20kh1" : mode === "disadvantage" ? "2d20kl1" : "1d20";
    // A stunned or paralyzed creature fails Strength and Dexterity saves without rolling.
    const dice =
      effect.type === "fail"
        ? null
        : context.roll(bonus === 0 ? d20 : `${d20} ${bonus < 0 ? "-" : "+"} ${Math.abs(bonus)}`);
    if (dice !== null && !dice.ok) {
      return { ok: false, code: "INVALID_DICE_NOTATION", message: dice.message };
    }
    const total = dice === null ? 0 : dice.outcome.total;
    const isSuccess = dice !== null && total >= message.dc;
    const full = damageRoll === null ? null : Math.max(0, damageRoll.total);
    const damage =
      full === null
        ? null
        : !isSuccess
          ? full
          : message.onSuccess === "half"
            ? Math.floor(full / 2)
            : 0;
    if (dice !== null) {
      next = ok(
        appendRoll(next, {
          id: context.newId(),
          label:
            `${token.name}: ${ability} save${modeNote(mode)}, DC ${message.dc} (${isSuccess ? "success" : "failure"})`.slice(
              0,
              120,
            ),
          visibility: token.isVisibleToPlayers ? message.visibility : "gm",
          author: context.author,
          rolledAt: context.now(),
          ...dice.outcome,
        }),
      );
    }
    let damageApplied: number | null = null;
    if (message.applyDamage && damage !== null && token.hitPoints !== null) {
      const current = next.tokens.find((item) => item.id === token.id)!.hitPoints!.current;
      const left = Math.max(0, current - damage);
      damageApplied = current - left;
      next = ok(setHitPoints(next, token.id, left));
    }
    results.push({
      tokenId: token.id,
      total,
      isSuccess,
      damage,
      damageApplied,
      isBonusKnown: token.saves !== null,
      isAutomaticFailure: effect.type === "fail",
      mode,
      reasons:
        effect.type === "fail"
          ? [`fails: ${effect.reason}`]
          : effect.reasons.map((item) => `${item.effect}: ${item.reason}`),
    });
  }

  return {
    ok: true,
    state: { ...next, revision: state.revision + 1 },
    outcome: { damageRoll, results },
  };
}

function ok(result: ActionResult): TableState {
  if (!result.ok) throw new Error(`Unexpected refusal: ${result.code}`);
  return result.state;
}
