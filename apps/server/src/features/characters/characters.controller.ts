import {
  characterActionSchema,
  characterRollRequestSchema,
  type Character,
  type CharacterHistoryEntry,
  type CharacterRoll,
  type CreationPreview,
  levelUpRequestSchema,
  type LevelUpOptions,
} from "@epiquest/schemas";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  StreamableFile,
} from "@nestjs/common";
import { parseOrReject } from "../../shared/validation/parse-or-reject.js";
import { renderCharacterSheetPdf } from "./character-sheet-pdf.js";
import { CharacterLevelUpService } from "./character-level-up.service.js";
import { CharacterLifeService } from "./character-life.service.js";
import { CharacterRollsService } from "./character-rolls.service.js";
import { CharactersService } from "./characters.service.js";

// TODO(#27): check character ownership once authentication exists (SEC-07).
@Controller()
export class CharactersController {
  constructor(
    private readonly characters: CharactersService,
    private readonly rolls: CharacterRollsService,
    private readonly life: CharacterLifeService,
    private readonly levelUps: CharacterLevelUpService,
  ) {}

  /** Summary before creation: remaining errors and computed statistics. */
  @Get("character-drafts/:id/preview")
  preview(@Param("id", ParseUUIDPipe) id: string): Promise<CreationPreview> {
    return this.characters.preview(id);
  }

  /** Creates the character from the draft; rejected (422) if a rule is not met. */
  @Post("character-drafts/:id/character")
  @HttpCode(201)
  create(@Param("id", ParseUUIDPipe) id: string): Promise<Character> {
    return this.characters.createFromDraft(id);
  }

  @Get("characters/:id")
  get(@Param("id", ParseUUIDPipe) id: string): Promise<Character> {
    return this.characters.get(id);
  }

  /** Roll from the sheet: the client sends the roll type, the server rolls and computes. */
  @Post("characters/:id/rolls")
  @HttpCode(201)
  async roll(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ): Promise<CharacterRoll> {
    const roll = await this.rolls.roll(
      id,
      parseOrReject(characterRollRequestSchema, body, "Invalid roll."),
    );
    if (!roll) throw new Error("The roller of a roll always receives it");
    return roll;
  }

  @Get("characters/:id/rolls")
  recentRolls(@Param("id", ParseUUIDPipe) id: string): Promise<CharacterRoll[]> {
    return this.rolls.recent(id);
  }

  /** Character life: HP, rests, inventory, money, notes. Every action is logged in the history. */
  @Post("characters/:id/actions")
  @HttpCode(200)
  act(@Param("id", ParseUUIDPipe) id: string, @Body() body: unknown): Promise<Character> {
    return this.life.act(id, parseOrReject(characterActionSchema, body, "Invalid action."));
  }

  @Get("characters/:id/history")
  history(@Param("id", ParseUUIDPipe) id: string): Promise<CharacterHistoryEntry[]> {
    return this.life.history(id);
  }

  /** Gains and choices for the next level; 422 at the maximum level. */
  @Get("characters/:id/level-up")
  levelUpOptions(@Param("id", ParseUUIDPipe) id: string): Promise<LevelUpOptions> {
    return this.levelUps.options(id);
  }

  /** Advances to the next level; the server validates the choices and rolls the hit die. */
  @Post("characters/:id/level-up")
  @HttpCode(200)
  levelUp(@Param("id", ParseUUIDPipe) id: string, @Body() body: unknown): Promise<Character> {
    return this.levelUps.levelUp(
      id,
      parseOrReject(levelUpRequestSchema, body, "Invalid level-up."),
    );
  }

  /** Sheet as a tagged (accessible) PDF, for download. */
  @Get("characters/:id/sheet.pdf")
  async sheetPdf(@Param("id", ParseUUIDPipe) id: string): Promise<StreamableFile> {
    const character = await this.characters.get(id);
    const fileName =
      character.name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "character";
    return new StreamableFile(await renderCharacterSheetPdf(character), {
      type: "application/pdf",
      disposition: `attachment; filename="${fileName}.pdf"`,
    });
  }
}
