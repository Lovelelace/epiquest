import { MAX_EXPRESSION_LENGTH } from "@epiquest/rules";
import { z } from "zod";

/** Longueur maximale du libellé d'un jet (« Attaque à l'épée »). */
export const MAX_ROLL_LABEL_LENGTH = 100;

/**
 * Demande de jet envoyée au serveur. L'expression est analysée par le moteur de dés, qui donne
 * des erreurs précises (code et position) : le contrat ne vérifie ici que sa forme.
 */
export const diceRollRequestSchema = z.object({
  expression: z.string().min(1).max(MAX_EXPRESSION_LENGTH),
  /** Libellé facultatif, affiché tel quel : à échapper à l'affichage (SEC-15). */
  label: z.string().trim().min(1).max(MAX_ROLL_LABEL_LENGTH).optional(),
});

export type DiceRollRequest = z.infer<typeof diceRollRequestSchema>;

const spanSchema = z.object({ start: z.number().int(), end: z.number().int() });

/** Résultat d'un groupe de dés : valeurs tirées, relances, dés gardés, sous-total. */
export const diceGroupRollSchema = z.object({
  count: z.number().int(),
  sides: z.number().int(),
  rolls: z.array(z.number().int()),
  rerolledFrom: z.array(z.number().int().nullable()),
  kept: z.array(z.boolean()),
  subtotal: z.number().int(),
  span: spanSchema,
});

/** Jet lancé par le serveur et enregistré dans l'historique. */
export const diceRollSchema = z.object({
  id: z.uuid(),
  /** Forme canonique : `2D6+3` devient `2d6 + 3`. */
  expression: z.string(),
  label: z.string().nullable(),
  total: z.number().int(),
  groups: z.array(diceGroupRollSchema),
  /** Détail lisible : `2d6 [3, 5] + 3 = 11`. */
  detail: z.string(),
  rolledAt: z.iso.datetime({ offset: true }),
});

/** Nombre maximal de jets renvoyés par `GET /dice/rolls`. */
export const MAX_DICE_ROLLS_PAGE = 100;

/**
 * Paramètres de `GET /dice/rolls` : `limit` jets, du plus récent au plus ancien. `before` reprend
 * après le jet qui termine la page précédente (son `nextCursor`).
 */
export const diceRollsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_DICE_ROLLS_PAGE).default(20),
  before: z.uuid().optional(),
});

/** Une page de l'historique. `nextCursor` est à passer en `before` ; `null` à la dernière page. */
export const diceRollsPageSchema = z.object({
  rolls: z.array(diceRollSchema),
  nextCursor: z.uuid().nullable(),
});

export type DiceRollsQuery = z.infer<typeof diceRollsQuerySchema>;
export type DiceRollsPage = z.infer<typeof diceRollsPageSchema>;
export type DiceGroupRoll = z.infer<typeof diceGroupRollSchema>;
export type DiceRoll = z.infer<typeof diceRollSchema>;
