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

/** Reads back a database row: the groups, stored as JSON, are validated again (DATA-05). */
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
 * Free dice rolls. The server is authoritative (SEC-01, SEC-02): it receives an expression,
 * rolls the dice itself with a secure generator and stores the roll in the history.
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
    if (!row) throw new Error("Roll inserted but no row returned");
    return toDiceRoll(row);
  }

  /**
   * One page of the history, from newest to oldest. Rows are sorted by date then by id, to
   * break ties between two rolls at the same date. The next page resumes after the `before`
   * roll: the comparison happens in the database, at the database's precision (microseconds),
   * not at a JavaScript date's precision (milliseconds), so that no roll is skipped.
   */
  async recent({ limit, before }: DiceRollsQuery): Promise<DiceRollsPage> {
    if (before !== undefined) await this.ensureRollExists(before);
    const after =
      before === undefined
        ? undefined
        : sql`(${diceRolls.rolledAt}, ${diceRolls.id}) < (select ${diceRolls.rolledAt}, ${diceRolls.id} from ${diceRolls} where ${diceRolls.id} = ${before})`;
    // One roll more than requested: if it exists, there is a next page.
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
        message: "This cursor matches no roll: start again from the first page.",
        details: { before: id },
      });
    }
  }

  private rollOrReject(input: string): ReturnType<typeof rollDice> {
    try {
      return rollDice(input, this.rollDie);
    } catch (error) {
      if (error instanceof DiceSyntaxError || error instanceof DiceEvaluationError) {
        // Uniform format (CODE-17), with the position to highlight the error in the input.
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
