import { schema, type SrdDatabase } from "@epiquest/db";
import {
  characterDraftSchema,
  draftChoicesSchema,
  EMPTY_DRAFT_CHOICES,
  type CharacterDraft,
  type CharacterDraftUpdate,
  type DraftChoices,
} from "@epiquest/schemas";
import { type RollDie, rollAbilityScores } from "@epiquest/rules";
import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { and, eq, isNull, or } from "drizzle-orm";
import { ROLL_DIE } from "../../shared/random/random.module.js";
import { SrdService } from "../srd/srd.service.js";
import { CHARACTER_DATABASE } from "./character-database.js";

const { characterDrafts } = schema;

type DraftChoicesUpdate = NonNullable<CharacterDraftUpdate["choices"]>;

/** Choices that depend on another choice: they are cleared when that one changes. */
const DEPENDENT_CHOICES: Partial<Record<keyof DraftChoices, (keyof DraftChoices)[]>> = {
  species: ["chosenSkills", "expertise"],
  background: ["chosenSkills", "expertise"],
  class: ["chosenSkills", "expertise", "subclass", "cantrips", "spells", "equipment"],
  abilityMethod: ["baseAbilityScores"],
};

/** Applies a partial update and clears choices that became inconsistent. */
export function mergeChoices(current: DraftChoices, update: DraftChoicesUpdate): DraftChoices {
  // Keys missing from the update keep their value; zod does not add undefined keys.
  const merged = { ...current, ...update } as DraftChoices;
  for (const [key, dependents] of Object.entries(DEPENDENT_CHOICES)) {
    const field = key as keyof DraftChoices; // keys of DEPENDENT_CHOICES, typed above
    if (field in update && update[field] !== current[field]) {
      for (const dependent of dependents ?? []) {
        if (!(dependent in update))
          Object.assign(merged, { [dependent]: EMPTY_DRAFT_CHOICES[dependent] });
      }
    }
  }
  return merged;
}

type DraftRow = typeof characterDrafts.$inferSelect;

function toDraft(row: DraftRow): CharacterDraft {
  // The contract also validates what comes out of the database.
  return characterDraftSchema.parse({
    id: row.id,
    step: row.step,
    choices: row.choices,
    abilityRolls: row.abilityRolls,
    updatedAt: row.updatedAt.toISOString(),
  });
}

export const draftNotFound = () =>
  new NotFoundException({ code: "DRAFT_NOT_FOUND", message: "This draft does not exist." });

/**
 * Drafts of the creation wizard. A visitor may start one without an account: it opens for whoever
 * has its address (a random identifier), until a signed-in user opens it and it becomes theirs.
 * A draft of an account opens for that account only; for anyone else it does not exist (SEC-07).
 * `userId` is `null` for a visitor.
 */
@Injectable()
export class DraftsService {
  constructor(
    @Inject(CHARACTER_DATABASE) private readonly db: SrdDatabase,
    private readonly srd: SrdService,
    @Inject(ROLL_DIE) private readonly rollDie: RollDie,
  ) {}

  async create(userId: string | null): Promise<CharacterDraft> {
    const [row] = await this.db
      .insert(characterDrafts)
      .values({ choices: EMPTY_DRAFT_CHOICES, ownerId: userId })
      .returning();
    if (!row) throw new Error("Draft creation returned no row");
    return toDraft(row);
  }

  async get(id: string, userId: string | null): Promise<CharacterDraft> {
    const isOpen = isNull(characterDrafts.ownerId);
    const [row] = await this.db
      .select()
      .from(characterDrafts)
      .where(
        and(
          eq(characterDrafts.id, id),
          userId === null ? isOpen : or(isOpen, eq(characterDrafts.ownerId, userId)),
        ),
      );
    if (!row) throw draftNotFound();
    if (row.ownerId === null && userId !== null) return this.claim(row, userId);
    return toDraft(row);
  }

  /**
   * A visitor's draft becomes the account's as soon as a signed-in user opens it: from then on
   * its address alone no longer opens it, so nobody else can save it as their character
   * (SEC-07). If another account claimed it first, it does not exist for this one.
   */
  private async claim(row: DraftRow, userId: string): Promise<CharacterDraft> {
    const [claimed] = await this.db
      .update(characterDrafts)
      .set({ ownerId: userId })
      .where(and(eq(characterDrafts.id, row.id), isNull(characterDrafts.ownerId)))
      .returning();
    if (claimed) return toDraft(claimed);
    const [mine] = await this.db
      .select()
      .from(characterDrafts)
      .where(and(eq(characterDrafts.id, row.id), eq(characterDrafts.ownerId, userId)));
    if (!mine) throw draftNotFound();
    return toDraft(mine);
  }

  /** Checks that the chosen SRD entries exist (404 otherwise). */
  private async checkReferences(update: DraftChoicesUpdate): Promise<void> {
    if (update.species) await this.srd.get("species", update.species);
    if (update.class) await this.srd.get("classes", update.class);
    if (update.background) await this.srd.get("backgrounds", update.background);
  }

  async update(
    id: string,
    userId: string | null,
    update: CharacterDraftUpdate,
  ): Promise<CharacterDraft> {
    const current = await this.get(id, userId);
    const choicesUpdate = update.choices ?? {};
    await this.checkReferences(choicesUpdate);
    const choices = draftChoicesSchema.parse(mergeChoices(current.choices, choicesUpdate));
    const [row] = await this.db
      .update(characterDrafts)
      .set({
        choices,
        step: update.step ?? current.step,
        updatedAt: new Date(),
      })
      .where(eq(characterDrafts.id, id))
      .returning();
    if (!row) throw draftNotFound();
    return toDraft(row);
  }

  /**
   * Rolls the six values (4d6, keep the 3 highest) server-side. Only one roll per draft:
   * no rerolling until good values come up. The rolls stay stored in the draft, then in the
   * character's history when it is created.
   */
  async rollAbilities(id: string, userId: string | null): Promise<CharacterDraft> {
    const current = await this.get(id, userId);
    if (current.abilityRolls) {
      throw new ConflictException({
        code: "ABILITIES_ALREADY_ROLLED",
        message: "The ability scores of this draft have already been rolled.",
      });
    }
    const abilityRolls = rollAbilityScores(this.rollDie);
    const choices = {
      ...current.choices,
      abilityMethod: "rolled" as const,
      baseAbilityScores: null,
    };
    const [row] = await this.db
      .update(characterDrafts)
      .set({ abilityRolls, choices, updatedAt: new Date() })
      .where(eq(characterDrafts.id, id))
      .returning();
    if (!row) throw draftNotFound();
    return toDraft(row);
  }
}
