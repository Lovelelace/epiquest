import type { ActionEffectsInput } from "../effects.js";

/** Examples taken from SRD 5.1, checked by hand against the rules text. */
export const validActions: Record<string, ActionEffectsInput> = {
  // Monster attack: fixed bonus, weapon damage.
  "goblin-scimitar": {
    activation: "action",
    effects: [
      {
        type: "attack",
        kind: "melee_weapon",
        attackBonus: 4,
        reach: 5,
        onHit: [{ type: "damage", dice: "1d6 + 2", damageType: "slashing" }],
      },
    ],
  },
  // Ranged attack with long range.
  "goblin-shortbow": {
    activation: "action",
    effects: [
      {
        type: "attack",
        kind: "ranged_weapon",
        attackBonus: 4,
        range: { normal: 80, long: 320 },
        onHit: [{ type: "damage", dice: "1d6 + 2", damageType: "piercing" }],
      },
    ],
  },
  // Thrown weapon: melee or ranged.
  "bandit-dagger": {
    activation: "action",
    effects: [
      {
        type: "attack",
        kind: "melee_or_ranged_weapon",
        attackBonus: 3,
        reach: 5,
        range: { normal: 20, long: 60 },
        onHit: [{ type: "damage", dice: "1d4 + 1", damageType: "piercing" }],
      },
    ],
  },
  // Swarm: zero reach, the target must be in its space.
  "swarm-of-rats-bites": {
    activation: "action",
    effects: [
      {
        type: "attack",
        kind: "melee_weapon",
        attackBonus: 2,
        reach: 0,
        onHit: [{ type: "damage", dice: "2d6", damageType: "piercing" }],
      },
    ],
  },
  // Saving throw, area, half damage on a success, dice per slot level.
  fireball: {
    activation: "action",
    range: 150,
    area: { shape: "sphere", size: 20 },
    effects: [
      {
        type: "saving_throw",
        ability: "dex",
        onFail: [{ type: "damage", dice: "8d6", damageType: "fire", perSlotLevel: "1d6" }],
        halfDamageOnSuccess: true,
      },
    ],
  },
  // Spell attack, effect on a miss (half the initial damage, written directly).
  "acid-arrow": {
    activation: "action",
    range: 90,
    effects: [
      {
        type: "attack",
        kind: "ranged_spell",
        onHit: [{ type: "damage", dice: "4d4", damageType: "acid", perSlotLevel: "1d4" }],
        onMiss: [{ type: "damage", dice: "2d4", damageType: "acid" }],
      },
    ],
  },
  // Healing with ability modifier.
  "cure-wounds": {
    activation: "action",
    range: "touch",
    effects: [{ type: "healing", dice: "1d8", addAbilityModifier: true, perSlotLevel: "1d8" }],
  },
  // Condition with duration, repeated saving throw and concentration.
  "hold-person": {
    activation: "action",
    range: 60,
    requiresConcentration: true,
    effects: [
      {
        type: "saving_throw",
        ability: "wis",
        onFail: [
          {
            type: "apply_condition",
            condition: "paralyzed",
            duration: { amount: 1, unit: "minute" },
            repeatSave: true,
          },
        ],
      },
    ],
  },
  // Dice modifier on attack rolls and saving throws.
  bless: {
    activation: "action",
    range: 30,
    requiresConcentration: true,
    effects: [
      {
        type: "modifier",
        target: "attack_roll",
        value: "1d4",
        duration: { amount: 1, unit: "minute" },
      },
      {
        type: "modifier",
        target: "saving_throw",
        value: "1d4",
        duration: { amount: 1, unit: "minute" },
      },
    ],
  },
  // Fixed modifier: AC bonus.
  "shield-of-faith": {
    activation: "bonus_action",
    range: 60,
    requiresConcentration: true,
    effects: [
      {
        type: "modifier",
        target: "armor_class",
        value: 2,
        duration: { amount: 10, unit: "minute" },
      },
    ],
  },
};

/** Rejected inputs, with the expected reason. */
export const invalidActions: Record<string, unknown> = {
  "no effect": { activation: "action", effects: [] },
  "unknown effect type": { activation: "action", effects: [{ type: "teleport" }] },
  "invalid dice": {
    activation: "action",
    effects: [{ type: "damage", dice: "2d", damageType: "fire" }],
  },
  "unknown damage type": {
    activation: "action",
    effects: [{ type: "damage", dice: "1d6", damageType: "holy" }],
  },
  "healing without dice": { activation: "action", effects: [{ type: "healing" }] },
  "unknown condition": {
    activation: "action",
    effects: [{ type: "apply_condition", condition: "asleep" }],
  },
  "modifier without target": {
    activation: "action",
    effects: [{ type: "modifier", value: 2 }],
  },
  "attack without outcome": {
    activation: "action",
    effects: [{ type: "attack", kind: "melee_weapon", onHit: [] }],
  },
  "attack nested in an attack": {
    activation: "action",
    effects: [
      {
        type: "attack",
        kind: "melee_weapon",
        onHit: [{ type: "attack", kind: "melee_weapon", onHit: [] }],
      },
    ],
  },
  "saving throw on an unknown ability": {
    activation: "action",
    effects: [
      {
        type: "saving_throw",
        ability: "luck",
        onFail: [{ type: "damage", dice: "1d6", damageType: "fire" }],
      },
    ],
  },
  "negative reach": {
    activation: "action",
    effects: [
      {
        type: "attack",
        kind: "melee_weapon",
        reach: -5,
        onHit: [{ type: "damage", dice: "1d4", damageType: "piercing" }],
      },
    ],
  },
  "negative range": {
    activation: "action",
    range: -5,
    effects: [{ type: "healing", dice: "1d4" }],
  },
  "unknown activation": { activation: "free", effects: [{ type: "healing", dice: "1d4" }] },
};
