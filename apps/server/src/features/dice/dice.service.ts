import { schema, type SrdDatabase } from "@epiquest/db";
import { DiceEvaluationError, DiceSyntaxError, rollDice, type RollDie } from "@epiquest/rules";
import {
  diceGroupRollSchema,
  diceRollSchema,
  type DiceRoll,
  type DiceRollRequest,
  type DiceRollsPage,
  type DiceRollsQuery,
} from "@epiquest/schemas";
import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { ROLL_DIE } from "../../shared/random/random.module.js";
import { DICE_DATABASE } from "./dice-database.js";

const { diceRolls } = schema;

type DiceRollRow = typeof diceRolls.$inferSelect;

/** Relit une ligne de la base : les groupes, stockés en JSON, sont revalidés (DATA-05). */
function toDiceRoll(row: DiceRollRow): DiceRoll {
  return diceRollSchema.parse({
    id: row.id,
    expression: row.expression,
    label: row.label,
    total: row.total,
    groups: z.array(diceGroupRollSchema).parse(row.groups),
    detail: row.detail,
    rolledAt: row.rolledAt.toISOString(),
  });
}

/**
 * Jets de dés libres. Le serveur fait autorité (SEC-01, SEC-02) : il reçoit une expression,
 * tire lui-même les dés avec un générateur sûr et enregistre le jet dans l'historique.
 */
@Injectable()
export class DiceService {
  constructor(
    @Inject(ROLL_DIE) private readonly rollDie: RollDie,
    @Inject(DICE_DATABASE) private readonly db: SrdDatabase,
  ) {}

  async roll(request: DiceRollRequest): Promise<DiceRoll> {
    const { expression, total, groups, detail } = this.rollOrReject(request.expression);
    const [row] = await this.db
      .insert(diceRolls)
      .values({ expression, label: request.label ?? null, total, groups, detail })
      .returning();
    if (!row) throw new Error("Jet enregistré sans ligne renvoyée");
    return toDiceRoll(row);
  }

  /**
   * Une page de l'historique, du plus récent au plus ancien. On trie par date puis par
   * identifiant, pour départager deux jets à la même date. La page suivante reprend après le
   * jet `before` : la comparaison se fait en base, à la précision de la base (la microseconde),
   * pas à celle d'une date JavaScript (la milliseconde), pour ne sauter aucun jet.
   */
  async recent({ limit, before }: DiceRollsQuery): Promise<DiceRollsPage> {
    if (before !== undefined) await this.ensureRollExists(before);
    const after =
      before === undefined
        ? undefined
        : sql`(${diceRolls.rolledAt}, ${diceRolls.id}) < (select ${diceRolls.rolledAt}, ${diceRolls.id} from ${diceRolls} where ${diceRolls.id} = ${before})`;
    // Un jet de plus que demandé : s'il existe, il y a une page suivante.
    const rows = await this.db
      .select()
      .from(diceRolls)
      .where(after)
      .orderBy(desc(diceRolls.rolledAt), desc(diceRolls.id))
      .limit(limit + 1);
    const page = rows.slice(0, limit);
    return {
      rolls: page.map(toDiceRoll),
      nextCursor: rows.length > limit ? (page.at(-1)?.id ?? null) : null,
    };
  }

  private async ensureRollExists(id: string): Promise<void> {
    const [found] = await this.db
      .select({ id: diceRolls.id })
      .from(diceRolls)
      .where(eq(diceRolls.id, id))
      .limit(1);
    if (!found) {
      throw new BadRequestException({
        code: "UNKNOWN_CURSOR",
        message: "Ce curseur ne correspond à aucun jet : repartez de la première page.",
        details: { before: id },
      });
    }
  }

  private rollOrReject(input: string): ReturnType<typeof rollDice> {
    try {
      return rollDice(input, this.rollDie);
    } catch (error) {
      if (error instanceof DiceSyntaxError || error instanceof DiceEvaluationError) {
        // Format uniforme (CODE-17), avec la position pour surligner l'erreur dans la saisie.
        throw new BadRequestException({
          code: error.code,
          message: error.message,
          details: { ...error.details, span: error.span },
        });
      }
      throw error;
    }
  }
}
