import { schema, type SrdDatabase } from "@epiquest/db";
import {
  type DerivedStatistics,
  deriveStatistics,
  spellSlots,
  validateCharacterChoices,
  type ValidationError,
} from "@epiquest/rules";
import {
  characterStateSchema,
  creationPreviewSchema,
  type Character,
  type CharacterDraft,
  type CharacterState,
  type CharacterSummary,
  type Coins,
  type CreationPreview,
} from "@epiquest/schemas";
import {
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { CHARACTER_DATABASE } from "./character-database.js";
import {
  type CharacterRecord,
  inventoryItem,
  storedChoicesSchema,
  toBuild,
  toCharacter,
} from "./character-builder.js";
import { CharacterReferencesService } from "./character-references.service.js";
import {
  CreationRulesService,
  type ResolvedOrigin,
  toCharacterChoices,
} from "./creation-rules.service.js";
import { draftNotFound, DraftsService } from "./drafts.service.js";

const { characters, characterDrafts, characterHistory } = schema;

const NO_COINS: Coins = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
const startingGoldSchema = z.looseObject({
  quantity: z.number().int(),
  unit: z.enum(["cp", "sp", "ep", "gp", "pp"]),
});

type CharacterRow = typeof characters.$inferSelect;

/** Character ready to be stored, assembled from a draft. */
interface AssembledCharacter {
  violations: ValidationError[];
  record: Omit<CharacterRecord, "id" | "createdAt" | "updatedAt"> | null;
  statistics: DerivedStatistics | null;
}

function violation(code: string, message: string, path: string): ValidationError {
  // Creation-specific codes, outside the engine's list (name, equipment).
  return { code, message, path } as ValidationError;
}

function equipmentViolations(draft: CharacterDraft, origin: ResolvedOrigin): ValidationError[] {
  const choices = origin.options.equipmentChoices;
  if (draft.choices.equipment.length !== choices.length) {
    return [
      violation(
        "EQUIPMENT_INCOMPLETE",
        "Choose an option for each starting equipment choice.",
        "equipment",
      ),
    ];
  }
  return draft.choices.equipment.flatMap((selected, index) =>
    selected < (choices[index]?.options.length ?? 0)
      ? []
      : [
          violation(
            "EQUIPMENT_NOT_ALLOWED",
            "This equipment option does not exist.",
            `equipment.${index}`,
          ),
        ],
  );
}

function toRecord(row: CharacterRow): CharacterRecord {
  return {
    id: row.id,
    name: row.name,
    level: row.level,
    subclassSlug: row.subclassSlug,
    choices: storedChoicesSchema.parse(row.choices),
    state: characterStateSchema.parse(row.state),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * Same response for a character that does not exist and for someone else's: it does not reveal
 * which characters exist.
 */
const characterNotFound = () =>
  new NotFoundException({
    code: "CHARACTER_NOT_FOUND",
    message: "This character does not exist.",
  });

@Injectable()
export class CharactersService {
  constructor(
    @Inject(CHARACTER_DATABASE) private readonly db: SrdDatabase,
    private readonly drafts: DraftsService,
    private readonly creationRules: CreationRulesService,
    private readonly references: CharacterReferencesService,
  ) {}

  /** Assembles the character from a draft and lists what prevents it from being created. */
  private async assemble(draft: CharacterDraft): Promise<AssembledCharacter> {
    const { choices } = draft;
    const violations: ValidationError[] = [];
    if (!choices.name)
      violations.push(violation("NAME_REQUIRED", "Give your character a name.", "name"));
    if (!choices.species || !choices.class || !choices.background) {
      violations.push(
        violation("ORIGIN_INCOMPLETE", "Choose a species, a class and a background.", "species"),
      );
      return { violations, record: null, statistics: null };
    }
    if (!choices.abilityMethod || !choices.baseAbilityScores) {
      violations.push(
        violation("ABILITIES_REQUIRED", "Assign the ability scores.", "baseAbilityScores"),
      );
      return { violations, record: null, statistics: null };
    }
    const origin = await this.creationRules.resolve(choices);
    const rules = {
      ...origin.rules,
      rolledScores: draft.abilityRolls?.map((roll) => roll.total) ?? null,
    };
    violations.push(...validateCharacterChoices(toCharacterChoices(choices, rules), rules));
    violations.push(...equipmentViolations(draft, origin));

    const items = new Map(origin.equipmentItems.map((item) => [item.slug, item]));
    const chosen = draft.choices.equipment.flatMap(
      (selected, index) => origin.options.equipmentChoices[index]?.options[selected]?.items ?? [],
    );
    const inventory = [...origin.options.fixedEquipment, ...chosen].flatMap((item) => {
      const entry = items.get(item.slug);
      return entry ? [inventoryItem(entry, item.quantity)] : [];
    });
    const background = await this.references.entry("backgrounds", choices.background);
    const gold = startingGoldSchema.safeParse(background.data.starting_gold);
    const slots = spellSlots(origin.classData.spellcasting?.progression ?? null, 1);
    const state: CharacterState = {
      currentHitPoints: 0,
      temporaryHitPoints: 0,
      hitDiceRemaining: 1,
      spellSlotsUsed: slots.slots.map(() => 0),
      pactSlotsUsed: 0,
      money: gold.success ? { ...NO_COINS, [gold.data.unit]: gold.data.quantity } : NO_COINS,
      inventory,
      notes: "",
    };
    const record = {
      name: choices.name ?? "",
      level: 1,
      subclassSlug: choices.subclass,
      choices: {
        abilityMethod: choices.abilityMethod,
        baseAbilityScores: choices.baseAbilityScores,
        abilityBonuses: [...origin.rules.originBonuses],
        skillProficiencies: [...origin.rules.grantedSkills, ...choices.chosenSkills],
        expertise: choices.expertise,
        cantrips: choices.cantrips,
        spells: choices.spells,
        hitPointGains: [],
      },
      state,
    };
    const subclassSlug =
      choices.subclass && origin.rules.subclass.options.includes(choices.subclass)
        ? choices.subclass
        : null;
    const references = await this.references.load({
      speciesSlug: choices.species,
      classSlug: choices.class,
      backgroundSlug: choices.background,
      subclassSlug,
    });
    const statistics = deriveStatistics(
      toBuild({ ...record, id: "", createdAt: new Date(), updatedAt: new Date() }, references),
    );
    state.currentHitPoints = statistics.hitPointMaximum;
    return { violations, record, statistics };
  }

  /** Summary: remaining errors and statistics computed by the engine. */
  async preview(draftId: string, userId: string | null): Promise<CreationPreview> {
    const { violations, statistics } = await this.assemble(await this.drafts.get(draftId, userId));
    return creationPreviewSchema.parse({ violations, statistics });
  }

  /**
   * Creates the character if its choices are valid (server decides), for the account `ownerId`,
   * then removes the draft. The draft may have been started without an account.
   */
  async createFromDraft(draftId: string, ownerId: string): Promise<Character> {
    const draft = await this.drafts.get(draftId, ownerId);
    const { violations, record } = await this.assemble(draft);
    if (
      violations.length > 0 ||
      !record ||
      !draft.choices.species ||
      !draft.choices.class ||
      !draft.choices.background
    ) {
      throw new UnprocessableEntityException({
        code: "CHARACTER_INVALID",
        message: "The character does not follow the rules: fix the reported issues.",
        details: violations,
      });
    }
    const id = await this.db.transaction(async (tx) => {
      // The draft goes first: a second creation at the same time finds none left to use.
      const used = await tx
        .delete(characterDrafts)
        .where(eq(characterDrafts.id, draftId))
        .returning({ id: characterDrafts.id });
      if (used.length === 0) throw draftNotFound();
      const [row] = await tx
        .insert(characters)
        .values({
          ownerId,
          name: record.name,
          level: record.level,
          speciesSlug: draft.choices.species ?? "",
          classSlug: draft.choices.class ?? "",
          backgroundSlug: draft.choices.background ?? "",
          subclassSlug: record.subclassSlug,
          choices: record.choices,
          state: record.state,
        })
        .returning({ id: characters.id });
      if (!row) throw new Error("Character creation returned no row");
      await tx.insert(characterHistory).values({
        characterId: row.id,
        type: "created",
        summary: `Created ${record.name} at level 1.`,
        payload: { abilityMethod: record.choices.abilityMethod, abilityRolls: draft.abilityRolls },
      });
      return row.id;
    });
    return this.get(id);
  }

  /** The account's characters, the last changed first. */
  async listOwnedBy(ownerId: string): Promise<CharacterSummary[]> {
    const rows = await this.db
      .select()
      .from(characters)
      .where(eq(characters.ownerId, ownerId))
      .orderBy(desc(characters.updatedAt), desc(characters.id));
    return this.summaries(rows);
  }

  /** Summaries of these characters, by identifier. For the games feature's lobby (ARCH-14). */
  async summariesOf(ids: string[]): Promise<Map<string, CharacterSummary>> {
    if (ids.length === 0) return new Map();
    const rows = await this.db.select().from(characters).where(inArray(characters.id, ids));
    return new Map((await this.summaries(rows)).map((summary) => [summary.id, summary]));
  }

  /** Refuses (404) anyone but the account the character belongs to (SEC-07). */
  async requireOwner(id: string, userId: string): Promise<void> {
    const { row } = await this.findRecord(id);
    if (row.ownerId !== userId) throw characterNotFound();
  }

  private async summaries(rows: CharacterRow[]): Promise<CharacterSummary[]> {
    return Promise.all(
      rows.map(async (row) => {
        const [species, characterClass] = await Promise.all([
          this.references.entry("species", row.speciesSlug),
          this.references.entry("classes", row.classSlug),
        ]);
        return {
          id: row.id,
          name: row.name,
          level: row.level,
          species: { slug: species.slug, name: species.name },
          class: { slug: characterClass.slug, name: characterClass.name },
        };
      }),
    );
  }

  async findRecord(id: string): Promise<{ record: CharacterRecord; row: CharacterRow }> {
    const [row] = await this.db.select().from(characters).where(eq(characters.id, id));
    if (!row) throw characterNotFound();
    return { record: toRecord(row), row };
  }

  async get(id: string): Promise<Character> {
    const { record, row } = await this.findRecord(id);
    return toCharacter(record, await this.references.load(row));
  }
}
