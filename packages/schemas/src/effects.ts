import { z } from "zod";
import { diceNotationSchema } from "./dice.js";

/** Abilities, by their SRD abbreviation. */
export const abilitySchema = z.enum(["str", "dex", "con", "int", "wis", "cha"]);

/** SRD 5.1 damage types. */
export const damageTypeSchema = z.enum([
  "acid",
  "bludgeoning",
  "cold",
  "fire",
  "force",
  "lightning",
  "necrotic",
  "piercing",
  "poison",
  "psychic",
  "radiant",
  "slashing",
  "thunder",
]);

/** SRD 5.1 conditions, by their database slug (`srd_conditions` table). */
export const conditionSchema = z.enum([
  "blinded",
  "charmed",
  "deafened",
  "exhaustion",
  "frightened",
  "grappled",
  "incapacitated",
  "invisible",
  "paralyzed",
  "petrified",
  "poisoned",
  "prone",
  "restrained",
  "stunned",
  "unconscious",
]);

const feet = z.number().int().positive();
/** Reach in feet; 0 = the target must be in the attacker's space (swarms). */
const reach = z.number().int().nonnegative();

/** Duration of an effect. Absent: the effect is instantaneous. */
export const durationSchema = z.object({
  amount: z.number().int().positive(),
  unit: z.enum(["round", "minute", "hour", "day"]),
});

/** Damage. `perSlotLevel`: dice added per slot level above the spell's level. */
export const damageEffectSchema = z.object({
  type: z.literal("damage"),
  dice: diceNotationSchema,
  damageType: damageTypeSchema,
  perSlotLevel: diceNotationSchema.optional(),
});

/** Healing. `addAbilityModifier`: adds the spellcasting ability modifier. */
export const healingEffectSchema = z.object({
  type: z.literal("healing"),
  dice: diceNotationSchema,
  addAbilityModifier: z.boolean().default(false),
  perSlotLevel: diceNotationSchema.optional(),
});

/** Applies a condition. `repeatSave`: the target repeats the save at the end of each of its turns. */
export const applyConditionEffectSchema = z.object({
  type: z.literal("apply_condition"),
  condition: conditionSchema,
  duration: durationSchema.optional(),
  repeatSave: z.boolean().default(false),
});

/** Temporary or permanent modifier of a game value (bonus or penalty). */
export const modifierEffectSchema = z.object({
  type: z.literal("modifier"),
  target: z.enum([
    "armor_class",
    "attack_roll",
    "damage_roll",
    "saving_throw",
    "ability_check",
    "speed",
  ]),
  value: z.union([z.number().int(), diceNotationSchema]),
  ability: abilitySchema.optional(),
  duration: durationSchema.optional(),
});

/** Effects applied to a target: outcome of an attack, of a saving throw, or direct. */
export const outcomeEffectSchema = z.discriminatedUnion("type", [
  damageEffectSchema,
  healingEffectSchema,
  applyConditionEffectSchema,
  modifierEffectSchema,
]);

/**
 * Attack roll. `attackBonus` absent: the user's attack bonus (spell, wielded weapon).
 * An SRD monster has a fixed bonus. `melee_or_ranged_weapon`: thrown weapon (dagger, javelin),
 * usable in melee (`reach`) or at range (`range`).
 */
export const attackEffectSchema = z.object({
  type: z.literal("attack"),
  kind: z.enum([
    "melee_weapon",
    "ranged_weapon",
    "melee_or_ranged_weapon",
    "melee_spell",
    "ranged_spell",
  ]),
  attackBonus: z.number().int().optional(),
  reach: reach.optional(),
  range: z.object({ normal: feet, long: feet.optional() }).optional(),
  onHit: z.array(outcomeEffectSchema).min(1),
  onMiss: z.array(outcomeEffectSchema).default([]),
});

/**
 * Saving throw forced on the target. `dc` absent: the user's spell save DC.
 * `halfDamageOnSuccess`: a successful save halves the damage of `onFail`.
 */
export const savingThrowEffectSchema = z.object({
  type: z.literal("saving_throw"),
  ability: abilitySchema,
  dc: z.number().int().positive().optional(),
  onFail: z.array(outcomeEffectSchema).min(1),
  onSuccess: z.array(outcomeEffectSchema).default([]),
  halfDamageOnSuccess: z.boolean().default(false),
});

/** A game effect: resolution (attack, saving throw) or direct outcome. */
export const effectSchema = z.discriminatedUnion("type", [
  attackEffectSchema,
  savingThrowEffectSchema,
  ...outcomeEffectSchema.options,
]);

/** Area of effect, in feet (size = radius, side or length depending on the shape). */
export const areaSchema = z.object({
  shape: z.enum(["sphere", "cone", "cube", "cylinder", "line"]),
  size: feet,
});

/**
 * What a spell, a feature or a monster attack does when used: its action cost, its range, its
 * area and its effects, resolved in order.
 */
export const actionEffectsSchema = z.object({
  activation: z.enum(["action", "bonus_action", "reaction"]),
  range: z.union([z.literal("self"), z.literal("touch"), feet]).optional(),
  area: areaSchema.optional(),
  requiresConcentration: z.boolean().default(false),
  effects: z.array(effectSchema).min(1),
});

export type Ability = z.infer<typeof abilitySchema>;
export type DamageType = z.infer<typeof damageTypeSchema>;
export type Condition = z.infer<typeof conditionSchema>;
export type Duration = z.infer<typeof durationSchema>;
export type DamageEffect = z.infer<typeof damageEffectSchema>;
export type HealingEffect = z.infer<typeof healingEffectSchema>;
export type ApplyConditionEffect = z.infer<typeof applyConditionEffectSchema>;
export type ModifierEffect = z.infer<typeof modifierEffectSchema>;
export type OutcomeEffect = z.infer<typeof outcomeEffectSchema>;
export type AttackEffect = z.infer<typeof attackEffectSchema>;
export type SavingThrowEffect = z.infer<typeof savingThrowEffectSchema>;
export type Effect = z.infer<typeof effectSchema>;
export type Area = z.infer<typeof areaSchema>;
export type ActionEffects = z.infer<typeof actionEffectsSchema>;
/** Shape accepted as input, before defaults are applied. */
export type ActionEffectsInput = z.input<typeof actionEffectsSchema>;
