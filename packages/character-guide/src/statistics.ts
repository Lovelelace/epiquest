import type { CharacterSummary, DerivedStatisticsContract } from "@epiquest/schemas";

/** Number with its sign, with a real minus: `+3`, `−1`. */
export function signed(value: number): string {
  return value >= 0 ? `+${value}` : `−${Math.abs(value)}`;
}

/** Main statistics of a character, as label and value. */
export function mainStatistics(statistics: DerivedStatisticsContract): [string, string][] {
  const facts: [string, string][] = [
    ["Armor Class", String(statistics.armorClass)],
    ["Hit points", String(statistics.hitPointMaximum)],
    ["Initiative", signed(statistics.initiative)],
    ["Speed", `${statistics.speed} feet`],
    ["Proficiency bonus", signed(statistics.proficiencyBonus)],
    ["Passive Perception", String(statistics.passivePerception)],
  ];
  if (statistics.spellcasting) {
    facts.push(["Spell save DC", String(statistics.spellcasting.saveDc)]);
    facts.push(["Spell attack", signed(statistics.spellcasting.attackBonus)]);
  }
  return facts;
}

/** "High Elf Wizard, level 3". */
export function describeCharacter(character: CharacterSummary): string {
  return `${character.species.name} ${character.class.name}, level ${character.level}`;
}
