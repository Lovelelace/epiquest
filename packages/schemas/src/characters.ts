import { SKILLS } from "@epiquest/rules";
import { z } from "zod";
import { diceGroupRollSchema } from "./dice-rolls.js";
import { abilitySchema } from "./effects.js";

// Character contracts: creation (draft), character sheet, rolls, character life and leveling up.

const slug = z.string().trim().min(1).max(100);
const isoDate = z.iso.datetime({ offset: true });
const nonNegative = z.number().int().min(0);

export const skillSchema = z.enum(SKILLS);
export const abilityScoresSchema = z.object({
  str: z.number().int().min(1).max(30),
  dex: z.number().int().min(1).max(30),
  con: z.number().int().min(1).max(30),
  int: z.number().int().min(1).max(30),
  wis: z.number().int().min(1).max(30),
  cha: z.number().int().min(1).max(30),
});
export const abilityMethodSchema = z.enum(["point-buy", "standard-array", "rolled"]);
export const abilityBonusSchema = z.object({
  ability: abilitySchema,
  amount: z.number().int().min(1).max(2),
  source: z.enum(["species", "background", "ability-score-improvement"]),
});

/** Rules validation error, returned by the server and shown by the wizard. */
export const ruleViolationSchema = z.object({
  code: z.string(),
  message: z.string(),
  path: z.string(),
});

// ---------------------------------------------------------------------------
// Creation draft (#31 to #33)

export const wizardStepSchema = z.enum([
  "species",
  "class",
  "background",
  "abilities",
  "skills",
  "equipment",
  "spells",
  "summary",
]);

/** Choices in progress: everything is optional until the character is created. */
export const draftChoicesSchema = z.object({
  name: z.string().trim().min(1).max(80).nullable(),
  /** Slug of the subspecies when there is one ("high-elf"), otherwise of the species. */
  species: slug.nullable(),
  class: slug.nullable(),
  background: slug.nullable(),
  abilityMethod: abilityMethodSchema.nullable(),
  baseAbilityScores: abilityScoresSchema.nullable(),
  chosenSkills: z.array(skillSchema).max(18),
  expertise: z.array(skillSchema).max(18),
  subclass: slug.nullable(),
  cantrips: z.array(slug).max(10),
  spells: z.array(slug).max(30),
  /** For each starting equipment group, the index of the selected option. */
  equipment: z.array(nonNegative).max(10),
});

export const EMPTY_DRAFT_CHOICES: z.infer<typeof draftChoicesSchema> = {
  name: null,
  species: null,
  class: null,
  background: null,
  abilityMethod: null,
  baseAbilityScores: null,
  chosenSkills: [],
  expertise: [],
  subclass: null,
  cantrips: [],
  spells: [],
  equipment: [],
};

/** 4d6 roll (keep the 3 highest), made by the server. */
export const abilityRollSchema = z.object({
  dice: z.array(z.number().int().min(1).max(6)).length(4),
  total: z.number().int().min(3).max(18),
});

export const characterDraftSchema = z.object({
  id: z.uuid(),
  step: wizardStepSchema,
  choices: draftChoicesSchema,
  /** The six rolls made by the server, if any. */
  abilityRolls: z.array(abilityRollSchema).length(6).nullable(),
  updatedAt: isoDate,
});

/** Partial update of a draft (`PATCH /character-drafts/:id`). */
export const characterDraftUpdateSchema = z.object({
  step: wizardStepSchema.optional(),
  choices: draftChoicesSchema.partial().optional(),
});

export const itemQuantitySchema = z.object({
  slug,
  name: z.string(),
  quantity: z.number().int().min(1),
});

/** What the origin choices allow for the next steps (`GET /character-drafts/:id/options`). */
export const creationOptionsSchema = z.object({
  skillChoice: z.object({ count: nonNegative, options: z.array(skillSchema) }),
  grantedSkills: z.array(skillSchema),
  expertiseCount: nonNegative,
  originBonuses: z.array(abilityBonusSchema),
  subclass: z.object({
    level: z.number().int(),
    options: z.array(itemQuantitySchema.omit({ quantity: true })),
  }),
  spellcasting: z
    .object({
      ability: abilitySchema,
      cantripsKnown: nonNegative,
      maxSpells: nonNegative,
      maxSpellLevel: nonNegative,
      spellList: z.array(
        z.object({ slug, name: z.string(), level: z.number().int().min(0).max(9) }),
      ),
    })
    .nullable(),
  fixedEquipment: z.array(itemQuantitySchema),
  equipmentChoices: z.array(
    z.object({
      description: z.string(),
      options: z.array(z.object({ label: z.string(), items: z.array(itemQuantitySchema) })),
    }),
  ),
});

// ---------------------------------------------------------------------------
// Character sheet (#33, #34)

const checkSchema = z.object({
  modifier: z.number().int(),
  proficiency: z.enum(["none", "proficient", "expertise"]),
});
const byAbility = <T extends z.ZodType>(value: T) =>
  z.object({ str: value, dex: value, con: value, int: value, wis: value, cha: value });

/** Statistics computed by the engine (`deriveStatistics`). */
export const derivedStatisticsSchema = z.object({
  level: z.number().int(),
  abilityScores: abilityScoresSchema,
  abilityModifiers: byAbility(z.number().int()),
  proficiencyBonus: z.number().int(),
  savingThrows: byAbility(checkSchema),
  skills: z.record(skillSchema, checkSchema),
  armorClass: z.number().int(),
  hasStealthDisadvantage: z.boolean(),
  hitPointMaximum: z.number().int(),
  hitDice: z.object({ die: z.number().int(), count: z.number().int() }),
  initiative: z.number().int(),
  speed: z.number().int(),
  passivePerception: z.number().int(),
  spellcasting: z
    .object({
      ability: abilitySchema,
      saveDc: z.number().int(),
      attackBonus: z.number().int(),
      slots: z.object({
        slots: z.array(z.number().int()),
        pact: z.object({ count: z.number().int(), slotLevel: z.number().int() }).nullable(),
      }),
    })
    .nullable(),
  carrying: z.object({
    weight: z.number(),
    capacity: z.number(),
    encumbrance: z.enum(["none", "encumbered", "heavily-encumbered", "overloaded"]),
  }),
});

export const coinsSchema = z.object({
  cp: nonNegative,
  sp: nonNegative,
  ep: nonNegative,
  gp: nonNegative,
  pp: nonNegative,
});

export const inventoryItemSchema = z.object({
  slug,
  name: z.string(),
  quantity: z.number().int().min(1),
  /** Unit weight in pounds. */
  weight: z.number().min(0),
  isEquipped: z.boolean(),
});

/** Current character state, which changes during play. */
export const characterStateSchema = z.object({
  currentHitPoints: nonNegative,
  temporaryHitPoints: nonNegative,
  hitDiceRemaining: nonNegative,
  /** Spent slots per spell level (index 0 = 1st level). */
  spellSlotsUsed: z.array(nonNegative),
  pactSlotsUsed: nonNegative,
  money: coinsSchema,
  inventory: z.array(inventoryItemSchema),
  notes: z.string().max(10_000),
});

export const attackSchema = z.object({
  slug,
  name: z.string(),
  attackBonus: z.number().int(),
  damage: z.string(),
  damageType: z.string(),
});

export const characterSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  level: z.number().int().min(1).max(20),
  species: itemQuantitySchema.omit({ quantity: true }),
  class: itemQuantitySchema.omit({ quantity: true }),
  background: itemQuantitySchema.omit({ quantity: true }),
  subclass: itemQuantitySchema.omit({ quantity: true }).nullable(),
  statistics: derivedStatisticsSchema,
  state: characterStateSchema,
  features: z.array(z.object({ slug, name: z.string(), level: z.number().int() })),
  cantrips: z.array(itemQuantitySchema.omit({ quantity: true })),
  spells: z.array(itemQuantitySchema.omit({ quantity: true }).extend({ level: z.number().int() })),
  attacks: z.array(attackSchema),
  createdAt: isoDate,
  updatedAt: isoDate,
});

/** A line of "My characters" (`GET /characters`), and a player's character in the lobby. */
export const characterSummarySchema = characterSchema.pick({
  id: true,
  name: true,
  level: true,
  species: true,
  class: true,
});

/** Summary preview: remaining errors and computed statistics (`GET …/preview`). */
export const creationPreviewSchema = z.object({
  violations: z.array(ruleViolationSchema),
  statistics: derivedStatisticsSchema.nullable(),
});

// ---------------------------------------------------------------------------
// Rolls from the character sheet (#34)

export const rollVisibilitySchema = z.enum(["public", "private", "hidden"]);

/** d20 roll: normal, with advantage (the best of 2d20) or with disadvantage (the worst). */
export const d20ModeSchema = z.enum(["normal", "advantage", "disadvantage"]);

export const characterRollRequestSchema = z.object({
  kind: z.enum(["ability", "save", "skill", "initiative", "attack", "damage"]),
  /** Ability, skill or weapon slug, depending on the roll kind. */
  key: slug.optional(),
  visibility: rollVisibilitySchema.default("public"),
  /** Advantage or disadvantage, for d20 rolls only (not for damage). */
  mode: d20ModeSchema.default("normal"),
});

/**
 * Roll as a recipient sees it, in the dice engine format: expression, dice groups, readable
 * detail (`2d20kh1 [15, (9)] + 5 = 20`). For a hidden roll, the player knows a roll happened but
 * receives neither the dice nor the total (SEC-08): `groups` is empty, `total` and `detail` are
 * `null`.
 */
export const characterRollSchema = z.object({
  id: z.uuid(),
  label: z.string(),
  expression: z.string(),
  groups: z.array(diceGroupRollSchema),
  detail: z.string().nullable(),
  total: z.number().int().nullable(),
  visibility: rollVisibilitySchema,
  rolledAt: isoDate,
});

// ---------------------------------------------------------------------------
// Character life (#35)

export const characterActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("damage"), amount: z.number().int().min(1).max(1000) }),
  z.object({ type: z.literal("heal"), amount: z.number().int().min(1).max(1000) }),
  z.object({ type: z.literal("temporary-hit-points"), amount: z.number().int().min(0).max(1000) }),
  z.object({ type: z.literal("short-rest"), hitDice: z.number().int().min(0).max(20) }),
  z.object({ type: z.literal("long-rest") }),
  z.object({
    type: z.literal("spell-slot"),
    /** Spell level of the slot, or a slot of Pact Magic. */
    slot: z.union([z.number().int().min(1).max(9), z.literal("pact")]),
    change: z.enum(["spend", "recover"]),
  }),
  z.object({ type: z.literal("add-item"), slug, quantity: z.number().int().min(1).max(1000) }),
  z.object({ type: z.literal("remove-item"), slug, quantity: z.number().int().min(1).max(1000) }),
  z.object({ type: z.literal("equip-item"), slug, isEquipped: z.boolean() }),
  z.object({
    type: z.literal("money"),
    /** Change per coin; spending makes change from larger coins. */
    delta: z.object({
      cp: z.number().int().optional(),
      sp: z.number().int().optional(),
      ep: z.number().int().optional(),
      gp: z.number().int().optional(),
      pp: z.number().int().optional(),
    }),
  }),
  z.object({ type: z.literal("notes"), notes: z.string().max(10_000) }),
]);

export const characterHistoryEntrySchema = z.object({
  id: z.uuid(),
  type: z.string(),
  summary: z.string(),
  at: isoDate,
});

// ---------------------------------------------------------------------------
// Leveling up (#36)

export const levelUpOptionsSchema = z.object({
  nextLevel: z.number().int(),
  hitDie: z.number().int(),
  averageHitPoints: z.number().int(),
  features: z.array(z.object({ slug, name: z.string() })),
  subclassOptions: z.array(itemQuantitySchema.omit({ quantity: true })),
  abilityScoreImprovement: z.boolean(),
  expertiseCount: nonNegative,
  newCantrips: nonNegative,
  maxSpells: nonNegative,
  spellList: z.array(z.object({ slug, name: z.string(), level: z.number().int().min(0).max(9) })),
});

export const levelUpRequestSchema = z.object({
  hitPointMethod: z.enum(["average", "roll"]),
  subclass: slug.optional(),
  abilityScoreImprovement: z
    .array(abilityBonusSchema.omit({ source: true }))
    .max(2)
    .default([]),
  expertise: z.array(skillSchema).max(4).default([]),
  cantrips: z.array(slug).max(5).default([]),
  /** Full list of known or prepared spells after leveling up. */
  spells: z.array(slug).max(30).optional(),
});

export type AbilityScores = z.infer<typeof abilityScoresSchema>;
export type AbilityMethod = z.infer<typeof abilityMethodSchema>;
export type RuleViolation = z.infer<typeof ruleViolationSchema>;
export type WizardStep = z.infer<typeof wizardStepSchema>;
export type DraftChoices = z.infer<typeof draftChoicesSchema>;
export type AbilityRoll = z.infer<typeof abilityRollSchema>;
export type CharacterDraft = z.infer<typeof characterDraftSchema>;
export type CharacterDraftUpdate = z.infer<typeof characterDraftUpdateSchema>;
export type CreationOptions = z.infer<typeof creationOptionsSchema>;
export type DerivedStatisticsContract = z.infer<typeof derivedStatisticsSchema>;
export type CreationPreview = z.infer<typeof creationPreviewSchema>;
export type Coins = z.infer<typeof coinsSchema>;
export type InventoryItem = z.infer<typeof inventoryItemSchema>;
export type CharacterState = z.infer<typeof characterStateSchema>;
export type Attack = z.infer<typeof attackSchema>;
export type Character = z.infer<typeof characterSchema>;
export type CharacterSummary = z.infer<typeof characterSummarySchema>;
export type RollVisibility = z.infer<typeof rollVisibilitySchema>;
export type D20Mode = z.infer<typeof d20ModeSchema>;
export type CharacterRollRequest = z.infer<typeof characterRollRequestSchema>;
export type CharacterRoll = z.infer<typeof characterRollSchema>;
export type CharacterAction = z.infer<typeof characterActionSchema>;
export type CharacterHistoryEntry = z.infer<typeof characterHistoryEntrySchema>;
export type LevelUpOptions = z.infer<typeof levelUpOptionsSchema>;
export type LevelUpRequest = z.infer<typeof levelUpRequestSchema>;
