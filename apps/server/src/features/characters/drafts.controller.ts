import {
  characterDraftUpdateSchema,
  creationOptionsSchema,
  type CharacterDraft,
  type CreationOptions,
} from "@epiquest/schemas";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import { parseOrReject } from "../../shared/validation/parse-or-reject.js";
import { AuthService } from "../auth/auth.service.js";
import { CreationRulesService } from "./creation-rules.service.js";
import { DraftsService } from "./drafts.service.js";

/**
 * Creation wizard drafts, saved at every step. Open to visitors without an account; saving the
 * character needs one (`POST /character-drafts/:id/character`).
 */
@Controller("character-drafts")
export class DraftsController {
  constructor(
    private readonly drafts: DraftsService,
    private readonly creationRules: CreationRulesService,
    private readonly auth: AuthService,
  ) {}

  @Post()
  @HttpCode(201)
  async create(@Req() request: Request): Promise<CharacterDraft> {
    return this.drafts.create(await this.userId(request));
  }

  @Get(":id")
  async get(
    @Req() request: Request,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<CharacterDraft> {
    return this.drafts.get(id, await this.userId(request));
  }

  @Patch(":id")
  async update(
    @Req() request: Request,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ): Promise<CharacterDraft> {
    return this.drafts.update(
      id,
      await this.userId(request),
      parseOrReject(characterDraftUpdateSchema, body, "Invalid draft."),
    );
  }

  /** Ability score roll (4d6, keep the 3 highest), only once per draft. */
  @Post(":id/ability-rolls")
  @HttpCode(201)
  async rollAbilities(
    @Req() request: Request,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<CharacterDraft> {
    return this.drafts.rollAbilities(id, await this.userId(request));
  }

  /** What the chosen origin allows: bonuses, skills, subclasses, spells, equipment. */
  @Get(":id/options")
  async options(
    @Req() request: Request,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<CreationOptions> {
    const draft = await this.drafts.get(id, await this.userId(request));
    const { options } = await this.creationRules.resolve(draft.choices);
    return creationOptionsSchema.parse(options);
  }

  /** The signed-in account, or `null` for a visitor. */
  private async userId(request: Request): Promise<string | null> {
    return (await this.auth.optionalAccountForCookies(request.headers.cookie))?.id ?? null;
  }
}
