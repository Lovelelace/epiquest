import { describe, expect, it } from "vitest";
import { monsterAttacks } from "./monster-attacks";

describe("monsterAttacks", () => {
  it("keeps the actions with an attack bonus and damage dice", () => {
    expect(
      monsterAttacks({
        actions: [
          { name: "Multiattack", desc: "Two attacks." },
          {
            name: "Bite",
            attack_bonus: 4,
            damage: [{ damage_dice: "2d4+2", damage_type: { name: "Piercing" } }],
          },
          {
            name: "Claw",
            attack_bonus: 6,
            damage: [
              { damage_dice: "1d8+4", damage_type: { name: "Slashing" } },
              { damage_dice: "1d6", damage_type: { name: "Fire" } },
            ],
          },
          { name: "Breath", damage: [{ damage_dice: "8d6" }] },
        ],
      }),
    ).toEqual([
      { name: "Bite", attackBonus: 4, damage: "2d4 + 2", damageType: "piercing" },
      { name: "Claw", attackBonus: 6, damage: "1d8 + 4 + 1d6", damageType: "slashing" },
    ]);
  });

  it("copes with a monster without actions", () => {
    expect(monsterAttacks({})).toEqual([]);
  });
});
