import { schema, type SrdDatabase } from "@epiquest/db";
import {
  type AbilityBonus,
  deriveStatistics,
  extendUsedSlots,
  hitPointGain,
  levelUpGains,
  MAX_SUPPORTED_LEVEL,
  type RollDie,
  type Skill,
  spellSlots,
  validateCharacterChoices,
} from "@epiquest/rules";
import {
  EMPTY_DRAFT_CHOICES,
  levelUpOptionsSchema,
  type Character,
  type DraftChoices,
  type LevelUpOptions,
  type LevelUpRequest,
} from "@epiquest/schemas";
import { Inject, Injectable, UnprocessableEntityException } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { ROLL_DIE } from "../../shared/random/random.module.js";
import { CHARACTER_DATABASE } from "./character-database.js";
import {
  type CharacterRecord,
  type StoredChoices,
  toBuild,
  toCharacter,
} from "./character-builder.js";
import { CharacterReferencesService } from "./character-references.service.js";
import { CharactersService } from "./characters.service.js";
import { CreationRulesService } from "./creation-rules.service.js";

const { characters, characterHistory } = schema;

type CharacterRow = Awaited<ReturnType<CharactersService["findRecord"]>>["row"];

function maxLevelReached(): UnprocessableEntityException {
  return new UnprocessableEntityException({
    code: "LEVEL_MAX_REACHED",
    message: `Level ${MAX_SUPPORTED_LEVEL} is the highest supported level.`,
  });
}

/** Origin choices of a created character, in the draft format, to resolve its rules. */
function originChoices(record: CharacterRecord, row: CharacterRow): DraftChoices {
  return {
    ...EMPTY_DRAFT_CHOICES,
    species: row.speciesSlug,
    class: row.classSlug,
    background: row.backgroundSlug,
    abilityMethod: record.choices.abilityMethod,
    baseAbilityScores: record.choices.baseAbilityScores,
  };
}

@Injectable()
export class CharacterLevelUpService {
  constructor(
    @Inject(CHARACTER_DATABASE) private readonly db: SrdDatabase,
    @Inject(ROLL_DIE) private readonly rollDie: RollDie,
    private readonly characters: CharactersService,
    private readonly creationRules: CreationRulesService,
    private readonly references: CharacterReferencesService,
  ) {}

  /** What the next level grants and the choices to make. */
  async options(id: string): Promise<LevelUpOptions> {
    const { record, row } = await this.characters.findRecord(id);
    if (record.level >= MAX_SUPPORTED_LEVEL) throw maxLevelReached();
    const nextLevel = record.level + 1;
    const origin = await this.creationRules.resolve(
      originChoices(record, row),
      nextLevel,
      this.improvements(record.choices),
    );
    const gains = levelUpGains(origin.progression, record.level);
    const spellcasting = origin.options.spellcasting;
    return levelUpOptionsSchema.parse({
      nextLevel,
      hitDie: origin.classData.hitDie,
      averageHitPoints: hitPointGain("average", origin.classData.hitDie, this.rollDie),
      features: origin.progression.features[nextLevel] ?? [],
      subclassOptions:
        gains.choosesSubclass && !record.subclassSlug
          ? [...origin.subclassNames].map(([slug, name]) => ({ slug, name }))
          : [],
      abilityScoreImprovement: gains.abilityScoreImprovement,
      expertiseCount: gains.expertiseCount,
      newCantrips: gains.newCantrips,
      maxSpells: spellcasting?.maxSpells ?? 0,
      spellList: spellcasting?.spellList ?? [],
    });
  }

  /**
   * Advances to the next level: validates the new choices with the engine at the new level,
   * rolls or takes the average of the hit die server-side, then stores and logs it.
   */
  async levelUp(id: string, request: LevelUpRequest): Promise<Character> {
    const { record, row } = await this.characters.findRecord(id);
    if (record.level >= MAX_SUPPORTED_LEVEL) throw maxLevelReached();
    const nextLevel = record.level + 1;
    const improvements: AbilityBonus[] = request.abilityScoreImprovement.map((bonus) => ({
      ...bonus,
      source: "ability-score-improvement",
    }));
    const abilityBonuses = [...record.choices.abilityBonuses, ...improvements];
    const origin = await this.creationRules.resolve(
      originChoices(record, row),
      nextLevel,
      abilityBonuses.filter((bonus) => bonus.source === "ability-score-improvement"),
    );
    const granted = new Set<string>(origin.rules.grantedSkills);
    const subclass = record.subclassSlug ?? request.subclass ?? null;
    const choices: StoredChoices = {
      ...record.choices,
      abilityBonuses,
      expertise: [...record.choices.expertise, ...request.expertise],
      cantrips: [...record.choices.cantrips, ...request.cantrips],
      spells: request.spells ?? record.choices.spells,
    };
    const violations = validateCharacterChoices(
      {
        level: nextLevel,
        abilityMethod: choices.abilityMethod,
        baseAbilityScores: choices.baseAbilityScores,
        abilityBonuses,
        // Skills validated at creation: those that do not come from the origin.
        chosenSkills: choices.skillProficiencies.filter((skill) => !granted.has(skill)) as Skill[],
        expertise: choices.expertise as Skill[],
        subclass,
        cantrips: choices.cantrips,
        spells: choices.spells,
      },
      {
        ...origin.rules,
        rolledScores:
          choices.abilityMethod === "rolled" ? Object.values(choices.baseAbilityScores) : null,
      },
    );
    if (violations.length > 0) {
      throw new UnprocessableEntityException({
        code: "LEVEL_UP_INVALID",
        message: "The choices for the new level do not follow the rules.",
        details: violations,
      });
    }

    const gain = hitPointGain(request.hitPointMethod, origin.classData.hitDie, this.rollDie);
    const subclassSlug =
      subclass && origin.rules.subclass.options.includes(subclass) ? subclass : null;
    const references = await this.references.load({ ...row, subclassSlug });
    const previousMaximum = deriveStatistics(toBuild(record, references)).hitPointMaximum;
    const leveled: CharacterRecord = {
      ...record,
      level: nextLevel,
      subclassSlug,
      choices: { ...choices, hitPointGains: [...choices.hitPointGains, gain] },
    };
    const maximum = deriveStatistics(toBuild(leveled, references)).hitPointMaximum;
    const slots = spellSlots(origin.classData.spellcasting?.progression ?? null, nextLevel);
    leveled.state = {
      ...record.state,
      currentHitPoints: record.state.currentHitPoints + maximum - previousMaximum,
      hitDiceRemaining: record.state.hitDiceRemaining + 1,
      spellSlotsUsed: extendUsedSlots(record.state.spellSlotsUsed, slots.slots.length),
    };
    leveled.updatedAt = new Date();

    await this.db.transaction(async (tx) => {
      await tx
        .update(characters)
        .set({
          level: leveled.level,
          subclassSlug: leveled.subclassSlug,
          choices: leveled.choices,
          state: leveled.state,
          updatedAt: leveled.updatedAt,
        })
        .where(eq(characters.id, id));
      await tx.insert(characterHistory).values({
        characterId: id,
        type: "level-up",
        summary: `Reached level ${nextLevel}: +${maximum - previousMaximum} maximum HP.`,
        payload: { request, hitPointGain: gain },
      });
    });
    return toCharacter(leveled, references);
  }

  private improvements(choices: StoredChoices): AbilityBonus[] {
    return choices.abilityBonuses.filter((bonus) => bonus.source === "ability-score-improvement");
  }
}
