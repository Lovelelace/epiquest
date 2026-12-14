import { schema, type SrdDatabase } from "@epiquest/db";
import {
  ABILITY_LABELS,
  isSkill,
  rollCheck,
  SKILL_LABELS,
  rollDamage,
  type RollDie,
  type RollResult,
} from "@epiquest/rules";
import {
  abilitySchema,
  characterRollSchema,
  diceGroupRollSchema,
  type Character,
  type CharacterRoll,
  type CharacterRollRequest,
} from "@epiquest/schemas";
import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { ROLL_DIE } from "../../shared/random/random.module.js";
import { CHARACTER_DATABASE } from "./character-database.js";
import { CharactersService } from "./characters.service.js";
import { rollForViewer } from "./roll-visibility.js";

const { characterRolls } = schema;
const RECENT_ROLLS = 20;

function unknownKey(kind: string): never {
  throw new BadRequestException({
    code: "INVALID_ROLL",
    message: `This ${kind} roll does not exist on the sheet.`,
  });
}

/** The server computes the modifier from the sheet: the client only sends an intent (SEC-03). */
function computeRoll(
  character: Character,
  request: CharacterRollRequest,
  rollDie: RollDie,
): { label: string; result: RollResult } {
  const { statistics } = character;
  const { mode } = request;
  if (request.kind === "damage" && mode !== "normal") {
    throw new BadRequestException({
      code: "INVALID_ROLL",
      message: "Advantage and disadvantage only apply to d20 rolls, not to damage.",
    });
  }
  switch (request.kind) {
    case "ability":
    case "save": {
      const ability = abilitySchema.safeParse(request.key);
      if (!ability.success) return unknownKey(request.kind === "save" ? "saving throw" : "ability");
      const name = ABILITY_LABELS[ability.data];
      return request.kind === "save"
        ? {
            label: `${name} saving throw`,
            result: rollCheck(rollDie, statistics.savingThrows[ability.data].modifier, mode),
          }
        : {
            label: `${name} check`,
            result: rollCheck(rollDie, statistics.abilityModifiers[ability.data], mode),
          };
    }
    case "skill": {
      if (!request.key || !isSkill(request.key)) return unknownKey("skill");
      return {
        label: SKILL_LABELS[request.key],
        result: rollCheck(rollDie, statistics.skills[request.key].modifier, mode),
      };
    }
    case "initiative":
      return { label: "Initiative", result: rollCheck(rollDie, statistics.initiative, mode) };
    case "attack":
    case "damage": {
      const attack = character.attacks.find((item) => item.slug === request.key);
      if (!attack) return unknownKey("attack");
      if (request.kind === "attack")
        return {
          label: `Attack: ${attack.name}`,
          result: rollCheck(rollDie, attack.attackBonus, mode),
        };
      // `attack.damage` is already an engine expression: `1d6 + 2`.
      return { label: `Damage: ${attack.name}`, result: rollDamage(rollDie, attack.damage, 0) };
    }
  }
}

type RollRow = typeof characterRolls.$inferSelect;

function toRoll(row: RollRow): CharacterRoll {
  return characterRollSchema.parse({
    id: row.id,
    label: row.label,
    expression: row.expression,
    // The groups, stored as JSON, are revalidated on read (DATA-05).
    groups: z.array(diceGroupRollSchema).parse(row.groups),
    detail: row.detail,
    total: row.total,
    visibility: row.visibility,
    rolledAt: row.rolledAt.toISOString(),
  });
}

@Injectable()
export class CharacterRollsService {
  constructor(
    @Inject(CHARACTER_DATABASE) private readonly db: SrdDatabase,
    @Inject(ROLL_DIE) private readonly rollDie: RollDie,
    private readonly characters: CharactersService,
  ) {}

  // TODO(#27): determine the recipient (player, GM) from the session once authentication exists.
  /** Makes the requested roll, stores it and returns it as the player should see it. */
  async roll(characterId: string, request: CharacterRollRequest): Promise<CharacterRoll | null> {
    const character = await this.characters.get(characterId);
    const { label, result } = computeRoll(character, request, this.rollDie);
    const [row] = await this.db
      .insert(characterRolls)
      .values({
        characterId,
        label,
        expression: result.expression,
        groups: result.groups,
        detail: result.detail,
        total: result.total,
        visibility: request.visibility,
      })
      .returning();
    if (!row) throw new Error("Stored roll returned no row");
    return rollForViewer(toRoll(row), "owner");
  }

  /** The character's latest rolls, filtered for the player. */
  async recent(characterId: string): Promise<CharacterRoll[]> {
    await this.characters.findRecord(characterId);
    const rows = await this.db
      .select()
      .from(characterRolls)
      .where(eq(characterRolls.characterId, characterId))
      .orderBy(desc(characterRolls.rolledAt))
      .limit(RECENT_ROLLS);
    return rows.flatMap((row) => {
      const roll = rollForViewer(toRoll(row), "owner");
      return roll ? [roll] : [];
    });
  }
}
