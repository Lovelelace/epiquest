import {
  characterActionSchema,
  characterRollRequestSchema,
  type Character,
  type CharacterHistoryEntry,
  type CharacterRoll,
  type CharacterSummary,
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
  Req,
  StreamableFile,
} from "@nestjs/common";
import type { Request } from "express";
import { parseOrReject } from "../../shared/validation/parse-or-reject.js";
import { AuthService } from "../auth/auth.service.js";
import { renderCharacterSheetPdf } from "./character-sheet-pdf.js";
import { CharacterLevelUpService } from "./character-level-up.service.js";
import { CharacterLifeService } from "./character-life.service.js";
import { CharacterRollsService } from "./character-rolls.service.js";
import { CharactersService } from "./characters.service.js";

/**
 * Characters. Every `/characters` route needs a signed-in account (`401 UNAUTHENTICATED`) and
 * answers for that account's characters only; someone else's does not exist (`404`, SEC-07). The
 * members of a game read each other's sheets through the games feature.
 */
@Controller()
export class CharactersController {
  constructor(
    private readonly characters: CharactersService,
    private readonly rolls: CharacterRollsService,
    private readonly life: CharacterLifeService,
    private readonly levelUps: CharacterLevelUpService,
    private readonly auth: AuthService,
  ) {}

  /** Summary before creation: remaining errors and computed statistics. */
  @Get("character-drafts/:id/preview")
  async preview(
    @Req() request: Request,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<CreationPreview> {
    const account = await this.auth.optionalAccountForCookies(request.headers.cookie);
    return this.characters.preview(id, account?.id ?? null);
  }

  /**
   * Creates the character from the draft, for the signed-in account (`401` for a visitor, whose
   * draft stays); rejected (422) if a rule is not met.
   */
  @Post("character-drafts/:id/character")
  @HttpCode(201)
  async create(
    @Req() request: Request,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<Character> {
    return this.characters.createFromDraft(id, await this.userId(request));
  }

  /** "My characters": the signed-in account's, the last changed first. */
  @Get("characters")
  async list(@Req() request: Request): Promise<CharacterSummary[]> {
    return this.characters.listOwnedBy(await this.userId(request));
  }

  @Get("characters/:id")
  async get(@Req() request: Request, @Param("id", ParseUUIDPipe) id: string): Promise<Character> {
    await this.requireOwner(request, id);
    return this.characters.get(id);
  }

  /** Roll from the sheet: the client sends the roll type, the server rolls and computes. */
  @Post("characters/:id/rolls")
  @HttpCode(201)
  async roll(
    @Req() request: Request,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ): Promise<CharacterRoll> {
    await this.requireOwner(request, id);
    const roll = await this.rolls.roll(
      id,
      parseOrReject(characterRollRequestSchema, body, "Invalid roll."),
    );
    if (!roll) throw new Error("The roller of a roll always receives it");
    return roll;
  }

  @Get("characters/:id/rolls")
  async recentRolls(
    @Req() request: Request,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<CharacterRoll[]> {
    await this.requireOwner(request, id);
    return this.rolls.recent(id);
  }

  /** Character life: HP, rests, inventory, money, notes. Every action is logged in the history. */
  @Post("characters/:id/actions")
  @HttpCode(200)
  async act(
    @Req() request: Request,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ): Promise<Character> {
    await this.requireOwner(request, id);
    return this.life.act(id, parseOrReject(characterActionSchema, body, "Invalid action."));
  }

  @Get("characters/:id/history")
  async history(
    @Req() request: Request,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<CharacterHistoryEntry[]> {
    await this.requireOwner(request, id);
    return this.life.history(id);
  }

  /** Gains and choices for the next level; 422 at the maximum level. */
  @Get("characters/:id/level-up")
  async levelUpOptions(
    @Req() request: Request,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<LevelUpOptions> {
    await this.requireOwner(request, id);
    return this.levelUps.options(id);
  }

  /** Advances to the next level; the server validates the choices and rolls the hit die. */
  @Post("characters/:id/level-up")
  @HttpCode(200)
  async levelUp(
    @Req() request: Request,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ): Promise<Character> {
    await this.requireOwner(request, id);
    return this.levelUps.levelUp(
      id,
      parseOrReject(levelUpRequestSchema, body, "Invalid level-up."),
    );
  }

  /** Sheet as a tagged (accessible) PDF, for download. */
  @Get("characters/:id/sheet.pdf")
  async sheetPdf(
    @Req() request: Request,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<StreamableFile> {
    await this.requireOwner(request, id);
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

  private async requireOwner(request: Request, id: string): Promise<void> {
    await this.characters.requireOwner(id, await this.userId(request));
  }

  private async userId(request: Request): Promise<string> {
    return (await this.auth.accountForCookies(request.headers.cookie)).id;
  }
}
