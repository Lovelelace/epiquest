import type { CharacterSummary } from "@epiquest/schemas";

/** "High Elf Wizard, level 3". */
export function describeCharacter(character: CharacterSummary): string {
  return `${character.species.name} ${character.class.name}, level ${character.level}`;
}
