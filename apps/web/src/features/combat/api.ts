import { abilityModifier } from "@epiquest/rules";
import { diceRollSchema, type DiceRoll } from "@epiquest/schemas";
import { apiRequest } from "@/shared/lib/http";
import { getSrdEntry, searchSrd, type SrdSummary } from "@/shared/lib/srd";
import type { NewCombatant } from "./tracker";

/** Initiative roll, made by the server (SEC-02) and kept in the dice history. */
export function rollInitiative(name: string, bonus: number): Promise<DiceRoll> {
  const expression = bonus === 0 ? "1d20" : `1d20 ${bonus > 0 ? "+" : "-"} ${Math.abs(bonus)}`;
  return apiRequest(diceRollSchema, "/dice/rolls", {
    method: "POST",
    body: { expression, label: `Initiative: ${name}` },
  });
}

export async function findMonsters(query: string): Promise<SrdSummary<"monsters">[]> {
  const page = await searchSrd("monsters", { q: query, pageSize: 8 });
  return page.items;
}

/** What a monster brings to the fight: hit points, Armor Class, Dexterity for initiative. */
export async function monsterCombatant(
  slug: string,
): Promise<Omit<NewCombatant, "name"> & { name: string }> {
  const monster = await getSrdEntry("monsters", slug);
  const dexterity = typeof monster.data.dexterity === "number" ? monster.data.dexterity : 10;
  return {
    name: monster.name,
    kind: "monster",
    monster: monster.slug,
    initiativeBonus: abilityModifier(dexterity),
    armorClass: monster.armorClass,
    maxHitPoints: Math.max(1, monster.hitPoints),
  };
}
