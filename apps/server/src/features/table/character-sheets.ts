import type { Character, TokenAttack } from "@epiquest/schemas";
import { NotFoundException } from "@nestjs/common";
import type { CharactersService } from "../characters/characters.service.js";

/** What the table takes from a character sheet to make its token. */
export interface TableCharacterSheet {
  id: string;
  name: string;
  hitPoints: { current: number; maximum: number };
  armorClass: number;
  initiativeBonus: number;
  attacks: TokenAttack[];
}

/** Character sheets as seen by the table (ARCH-14): the characters feature provides them. */
export interface CharacterSheets {
  /** The sheet, or `null` if no character has this id. */
  find(characterId: string): Promise<TableCharacterSheet | null>;
}

export const CHARACTER_SHEETS = Symbol("CHARACTER_SHEETS");

/** Reads the sheets through the characters feature's service. */
export class CharactersServiceSheets implements CharacterSheets {
  constructor(private readonly characters: Pick<CharactersService, "get">) {}

  async find(characterId: string): Promise<TableCharacterSheet | null> {
    try {
      return toTableSheet(await this.characters.get(characterId));
    } catch (error) {
      if (error instanceof NotFoundException) return null;
      throw error;
    }
  }
}

export function toTableSheet(character: Character): TableCharacterSheet {
  const maximum = Math.max(1, character.statistics.hitPointMaximum);
  return {
    id: character.id,
    name: character.name,
    hitPoints: { current: Math.min(maximum, character.state.currentHitPoints), maximum },
    armorClass: Math.min(50, Math.max(0, character.statistics.armorClass)),
    initiativeBonus: Math.min(20, Math.max(-10, character.statistics.initiative)),
    attacks: character.attacks.slice(0, 20).map((attack) => ({
      name: attack.name,
      attackBonus: Math.min(30, Math.max(-20, attack.attackBonus)),
      damage: attack.damage,
      damageType: attack.damageType.toLowerCase(),
    })),
  };
}
