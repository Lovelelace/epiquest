import { MAX_TOKEN_ATTACKS, type TokenAttack } from "@epiquest/schemas";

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
