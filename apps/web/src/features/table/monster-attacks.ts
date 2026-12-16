import { abilityModifier, ABILITIES, type Ability } from "@epiquest/rules";
import {
  DEFAULT_TOKEN_SPEED_FEET,
  MAX_TOKEN_ATTACKS,
  MAX_TOKEN_SPEED_FEET,
  type TokenAttack,
  type TokenSaves,
} from "@epiquest/schemas";

const SCORE_FIELDS: Record<Ability, string> = {
  str: "strength",
  dex: "dexterity",
  con: "constitution",
  int: "intelligence",
  wis: "wisdom",
  cha: "charisma",
};

/**
 * The saving throw bonuses of an SRD monster: its "Saving Throw: DEX" proficiencies when the stat
 * block lists them, the ability modifier otherwise.
 */
export function monsterSaves(data: Record<string, unknown>): TokenSaves {
  const proficient = new Map<string, number>();
  for (const entry of Array.isArray(data.proficiencies) ? data.proficiencies : []) {
    const { value, proficiency } = (entry ?? {}) as {
      value?: unknown;
      proficiency?: { index?: unknown };
    };
    const index = proficiency?.index;
    if (
      typeof value === "number" &&
      typeof index === "string" &&
      index.startsWith("saving-throw-")
    ) {
      proficient.set(index.slice("saving-throw-".length), value);
    }
  }
  const saves = {} as TokenSaves;
  for (const ability of ABILITIES) {
    const score = data[SCORE_FIELDS[ability]];
    const bonus =
      proficient.get(ability) ?? abilityModifier(typeof score === "number" ? score : 10);
    saves[ability] = Math.max(-20, Math.min(30, bonus));
  }
  return saves;
}

interface SrdDamage {
  damage_dice?: unknown;
  damage_type?: { name?: unknown };
}

/**
 * The attacks of an SRD monster, from its actions: those with an attack bonus and damage dice.
 * Several damage parts add up ("1d8 + 2 + 2d6", the type of the first one).
 */
export function monsterAttacks(data: Record<string, unknown>): TokenAttack[] {
  const actions = Array.isArray(data.actions) ? data.actions : [];
  const attacks: TokenAttack[] = [];
  for (const action of actions) {
    if (typeof action !== "object" || action === null) continue;
    const { name, attack_bonus: bonus, damage } = action as Record<string, unknown>;
    if (typeof name !== "string" || typeof bonus !== "number" || !Array.isArray(damage)) continue;
    const parts = (damage as SrdDamage[]).filter(
      (part): part is SrdDamage & { damage_dice: string } => typeof part.damage_dice === "string",
    );
    if (parts.length === 0) continue;
    const type = parts[0]!.damage_type?.name;
    attacks.push({
      name: name.slice(0, 120),
      attackBonus: Math.max(-20, Math.min(30, bonus)),
      damage: parts.map((part) => part.damage_dice.replace(/\s*([+-])\s*/g, " $1 ")).join(" + "),
      damageType: typeof type === "string" ? type.toLowerCase() : "",
    });
  }
  return attacks.slice(0, MAX_TOKEN_ATTACKS);
}

/**
 * The walking speed of an SRD monster for its token, in feet: its "walk" speed ("30 ft."), down
 * to a whole cell. A stat block without one (a flying-only creature) gets the default 30 ft.
 */
export function monsterWalkSpeed(data: Record<string, unknown>): number {
  const speed = (data.speed ?? {}) as { walk?: unknown };
  const feet = typeof speed.walk === "string" ? Number.parseInt(speed.walk, 10) : Number.NaN;
  if (!Number.isFinite(feet)) return DEFAULT_TOKEN_SPEED_FEET;
  return Math.min(MAX_TOKEN_SPEED_FEET, Math.max(0, Math.floor(feet / 5) * 5));
}
