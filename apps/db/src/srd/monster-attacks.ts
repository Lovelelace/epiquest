import {
  actionEffectsSchema,
  damageTypeSchema,
  type ActionEffects,
  type AttackEffect,
  type DamageEffect,
} from "@epiquest/schemas";
import { z } from "zod";

/** Monster action as it appears in the source (`actions` field). */
export const sourceMonsterActionSchema = z.looseObject({
  name: z.string(),
  desc: z.string(),
  attack_bonus: z.number().int().optional(),
  damage: z.array(z.looseObject({})).optional(),
});
export type SourceMonsterAction = z.infer<typeof sourceMonsterActionSchema>;

const sourceDamageSchema = z.object({
  damage_dice: z.string(),
  damage_type: z.looseObject({ index: damageTypeSchema }),
  /** Present when this damage depends on a saving throw rather than on the hit. */
  dc: z.unknown().optional(),
});

/**
 * Result of converting an action:
 * - `full`: attack roll and damage converted, nothing else in the text;
 * - `partial`: attack roll and damage converted, but the text describes an extra effect
 *   (condition, saving throw…) that the GM applies by hand;
 * - `none`: action not converted, available as text only (`reason` explains why).
 */
export interface MonsterAction {
  name: string;
  description: string;
  conversion: "full" | "partial" | "none";
  effects: ActionEffects | null;
  reason?: string;
}

const ATTACK_HEADER = /^(Melee or Ranged|Melee|Ranged) (Weapon|Spell) Attack: [+-]\d+ to hit/;
const REACH = /reach (\d+) ft\./;
const RANGE = /range (\d+)(?:\/(\d+))? ft\./;
/** Expected ending of an attack with no extra effect: "… slashing damage." or "… plus 7 (2d6) fire damage." */
const ONLY_DAMAGE_AFTER_HIT = /Hit: (?:\d+ (?:\([^)]*\) )?[a-z]+ damage(?:,| plus| and|\s)*)+\.$/;

const damageChoiceSchema = z.looseObject({
  choose: z.number(),
  from: z.looseObject({ options: z.array(z.looseObject({})).min(1) }),
});

/**
 * Damage choice (versatile weapon: one or two hands): the first option of the source is kept,
 * the other stays in the text and the conversion is marked partial.
 */
function firstOption(damage: Record<string, unknown>): Record<string, unknown> {
  const choice = damageChoiceSchema.safeParse(damage);
  return choice.success ? (choice.data.from.options[0] ?? damage) : damage;
}

function kindOf(header: RegExpExecArray): AttackEffect["kind"] {
  const [, distance, source] = header;
  if (distance === "Melee or Ranged") return "melee_or_ranged_weapon";
  if (distance === "Melee") return source === "Weapon" ? "melee_weapon" : "melee_spell";
  return source === "Weapon" ? "ranged_weapon" : "ranged_spell";
}

function unconverted(action: SourceMonsterAction, reason: string): MonsterAction {
  return { name: action.name, description: action.desc, conversion: "none", effects: null, reason };
}

/** Converts a monster action into effects, or explains why it cannot be converted. */
export function convertMonsterAction(action: SourceMonsterAction): MonsterAction {
  if (action.attack_bonus === undefined) return unconverted(action, "no attack roll");
  const description = action.desc.trim();
  const header = ATTACK_HEADER.exec(description);
  if (!header) return unconverted(action, "unrecognized attack type");

  const damages = z.array(sourceDamageSchema).min(1).safeParse(action.damage?.map(firstOption));
  if (!damages.success) return unconverted(action, "missing or unrecognized damage");
  const hasChoice = action.damage?.some((damage) => damage !== firstOption(damage)) ?? false;

  const reach = REACH.exec(description);
  const range = RANGE.exec(description);
  const hitDamages = damages.data.filter((damage) => damage.dc === undefined);
  if (hitDamages.length === 0) return unconverted(action, "damage subject to a saving throw");
  const onHit: DamageEffect[] = hitDamages.map((damage) => ({
    type: "damage",
    dice: damage.damage_dice,
    damageType: damage.damage_type.index,
  }));
  const result = actionEffectsSchema.safeParse({
    activation: "action",
    effects: [
      {
        type: "attack",
        kind: kindOf(header),
        attackBonus: action.attack_bonus,
        reach: reach ? Number(reach[1]) : undefined,
        range: range
          ? { normal: Number(range[1]), long: range[2] ? Number(range[2]) : undefined }
          : undefined,
        onHit,
      },
    ],
  });
  if (!result.success) return unconverted(action, "invalid effects");

  return {
    name: action.name,
    description: action.desc,
    conversion:
      ONLY_DAMAGE_AFTER_HIT.test(description) &&
      hitDamages.length === damages.data.length &&
      !hasChoice
        ? "full"
        : "partial",
    effects: result.data,
  };
}

/** Summary of the attack conversion, printed at the end of the import. */
export interface MonsterAttackReport {
  /** Actions with an attack bonus in the source. */
  attacks: number;
  full: number;
  partial: number;
  unconverted: { monster: string; action: string; reason: string }[];
}

/** Computes the attack conversion summary for the source monsters. */
export function reportMonsterAttacks(
  monsters: { index: string; actions: SourceMonsterAction[] }[],
): MonsterAttackReport {
  const report: MonsterAttackReport = { attacks: 0, full: 0, partial: 0, unconverted: [] };
  for (const monster of monsters) {
    for (const action of monster.actions.filter(
      (candidate) => candidate.attack_bonus !== undefined,
    )) {
      const converted = convertMonsterAction(action);
      report.attacks += 1;
      if (converted.conversion === "full") report.full += 1;
      else if (converted.conversion === "partial") report.partial += 1;
      else {
        report.unconverted.push({
          monster: monster.index,
          action: action.name,
          reason: converted.reason ?? "",
        });
      }
    }
  }
  return report;
}
