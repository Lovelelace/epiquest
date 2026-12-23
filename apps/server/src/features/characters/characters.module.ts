import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { SrdModule } from "../srd/srd.module.js";
import { characterDatabaseProvider } from "./character-database.js";
import { CharacterLevelUpService } from "./character-level-up.service.js";
import { CharacterLifeService } from "./character-life.service.js";
import { CharacterRollsService } from "./character-rolls.service.js";
import { CharacterReferencesService } from "./character-references.service.js";
import { CharactersController } from "./characters.controller.js";
import { CharactersService } from "./characters.service.js";
import { CreationRulesService } from "./creation-rules.service.js";
import { DraftsController } from "./drafts.controller.js";
import { DraftsService } from "./drafts.service.js";

/** Characters: creation wizard, sheet, character life and level-up. */
@Module({
  imports: [SrdModule, AuthModule],
  controllers: [DraftsController, CharactersController],
  providers: [
    DraftsService,
    CreationRulesService,
    CharacterReferencesService,
    CharactersService,
    CharacterRollsService,
    CharacterLifeService,
    CharacterLevelUpService,
    characterDatabaseProvider,
  ],
  // The game table reads sheets to put characters on the map, and writes the damage they take;
  // the lobby shows the players' characters.
  exports: [CharactersService, CharacterLifeService],
})
export class CharactersModule {}
