import {
  MAX_TOKEN_SPEED_FEET,
  type Character,
  type TableState,
  type TokenAttack,
  type TokenSaves,
} from "@epiquest/schemas";
import { NotFoundException } from "@nestjs/common";
import type { CampaignsService } from "../campaigns/campaigns.service.js";
import type { CharacterLifeService } from "../characters/character-life.service.js";
import type { CharactersService } from "../characters/characters.service.js";

/** What the table takes from a character sheet to make its token. */
export interface TableCharacterSheet {
  id: string;
  /** The player who brings the character to the game: its token is theirs. */
  ownerId: string | null;
  name: string;
  hitPoints: { current: number; maximum: number };
  armorClass: number;
  initiativeBonus: number;
  /** Walking speed in feet, a multiple of 5 within the table's bounds. */
  speed: number;
  attacks: TokenAttack[];
  saves: TokenSaves;
}

/** Damage or healing to write on a sheet: what happened to the character's token. */
export interface HitPointChange {
  type: "damage" | "heal";
  amount: number;
}

/** Character sheets as seen by the table (ARCH-14): the characters feature provides them. */
export interface CharacterSheets {
  /** The sheet, or `null` if no player brings this character to the game. */
  find(campaignId: string, characterId: string): Promise<TableCharacterSheet | null>;
  /**
   * Writes damage or healing taken at the table on the sheet, in the character's history. Does
   * nothing for a character that is not, or no longer, in the game.
   */
  changeHitPoints(campaignId: string, characterId: string, change: HitPointChange): Promise<void>;
}

/**
 * What the sheets must learn from a table change: the hit points lost or regained by tokens
 * linked to a character. A token that appears or leaves the map changes nothing.
 */
export function hitPointChanges(
  previous: TableState,
  next: TableState,
): { characterId: string; change: HitPointChange }[] {
  const before = new Map(previous.tokens.map((token) => [token.id, token]));
  const changes: { characterId: string; change: HitPointChange }[] = [];
  for (const token of next.tokens) {
    const old = before.get(token.id);
    if (token.characterId === null || old?.hitPoints == null || token.hitPoints === null) continue;
    const difference = token.hitPoints.current - old.hitPoints.current;
    if (difference === 0) continue;
    changes.push({
      characterId: token.characterId,
      change:
        difference < 0
          ? { type: "damage", amount: -difference }
          : { type: "heal", amount: difference },
    });
  }
  return changes;
}

export const CHARACTER_SHEETS = Symbol("CHARACTER_SHEETS");

/**
 * Reads the sheets through the characters feature, for the characters that players brought to the
 * game (games feature): a GM never reaches the sheet of a character outside their game (SEC-07).
 */
export class CharactersServiceSheets implements CharacterSheets {
  constructor(
    private readonly characters: Pick<CharactersService, "get">,
    private readonly life: Pick<CharacterLifeService, "act">,
    private readonly games: Pick<CampaignsService, "characterOwnerIn">,
  ) {}

  async changeHitPoints(
    campaignId: string,
    characterId: string,
    change: HitPointChange,
  ): Promise<void> {
    if ((await this.games.characterOwnerIn(campaignId, characterId)) === null) return;
    await this.life.act(characterId, change);
  }

  async find(campaignId: string, characterId: string): Promise<TableCharacterSheet | null> {
    const ownerId = await this.games.characterOwnerIn(campaignId, characterId);
    if (ownerId === null) return null;
    try {
      return { ...toTableSheet(await this.characters.get(characterId)), ownerId };
    } catch (error) {
      if (error instanceof NotFoundException) return null;
      throw error;
    }
  }
}

export function toTableSheet(character: Character): Omit<TableCharacterSheet, "ownerId"> {
  const maximum = Math.max(1, character.statistics.hitPointMaximum);
  return {
    id: character.id,
    name: character.name,
    hitPoints: { current: Math.min(maximum, character.state.currentHitPoints), maximum },
    armorClass: Math.min(50, Math.max(0, character.statistics.armorClass)),
    initiativeBonus: Math.min(20, Math.max(-10, character.statistics.initiative)),
    speed: tokenSpeed(character.statistics.speed),
    saves: {
      str: bounded(character.statistics.savingThrows.str.modifier),
      dex: bounded(character.statistics.savingThrows.dex.modifier),
      con: bounded(character.statistics.savingThrows.con.modifier),
      int: bounded(character.statistics.savingThrows.int.modifier),
      wis: bounded(character.statistics.savingThrows.wis.modifier),
      cha: bounded(character.statistics.savingThrows.cha.modifier),
    },
    attacks: character.attacks.slice(0, 20).map((attack) => ({
      name: attack.name,
      attackBonus: Math.min(30, Math.max(-20, attack.attackBonus)),
      damage: attack.damage,
      damageType: attack.damageType.toLowerCase(),
    })),
  };
}

/** A sheet's speed as a token's: down to a whole cell (5 ft), within the table's bounds. */
function tokenSpeed(feet: number): number {
  return Math.min(MAX_TOKEN_SPEED_FEET, Math.max(0, Math.floor(feet / 5) * 5));
}

function bounded(bonus: number): number {
  return Math.min(30, Math.max(-20, bonus));
}
