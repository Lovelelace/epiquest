import { STANDARD_ARRAY, type Skill } from "@epiquest/rules";
import type { AbilityScores, CreationOptions, DraftChoices } from "@epiquest/schemas";
import type { ClassGuide } from "./class-guides";

/** The suggested items that are on offer, completed from the offer up to `count`. */
function pick<T>(suggested: readonly T[], offered: readonly T[], count: number): T[] {
  const chosen = suggested.filter((item) => offered.includes(item)).slice(0, count);
  for (const item of offered) {
    if (chosen.length >= count) break;
    if (!chosen.includes(item)) chosen.push(item);
  }
  return chosen;
}

/** The standard array, highest value on the class's most important ability. */
export function suggestedScores(guide: ClassGuide): AbilityScores {
  const values = [...STANDARD_ARRAY].sort((a, b) => b - a);
  const scores = {} as AbilityScores;
  guide.abilityPriority.forEach((ability, index) => {
    scores[ability] = values[index] ?? 8;
  });
  return scores;
}

export function suggestedSkills(
  guide: ClassGuide,
  options: CreationOptions,
): Pick<DraftChoices, "chosenSkills" | "expertise"> {
  const choosable = options.skillChoice.options.filter(
    (skill) => !options.grantedSkills.includes(skill),
  );
  const chosenSkills = pick(guide.skills, choosable, options.skillChoice.count);
  const proficient: Skill[] = [...options.grantedSkills, ...chosenSkills];
  const expertise = pick(guide.expertise ?? [], proficient, options.expertiseCount);
  return { chosenSkills, expertise };
}

/** For each equipment choice, the suggested option, otherwise the first one. */
export function suggestedEquipment(guide: ClassGuide, options: CreationOptions): number[] {
  return options.equipmentChoices.map((choice) => {
    const index = choice.options.findIndex((option) => guide.equipment.includes(option.label));
    return Math.max(index, 0);
  });
}

export function suggestedSpells(
  guide: ClassGuide,
  options: CreationOptions,
  spellCount: number,
): Pick<DraftChoices, "cantrips" | "spells"> {
  const spellcasting = options.spellcasting;
  if (!spellcasting) return { cantrips: [], spells: [] };
  const slugs = (cantrip: boolean) =>
    spellcasting.spellList
      .filter((spell) => (spell.level === 0) === cantrip)
      .map((spell) => spell.slug);
  return {
    cantrips: pick(guide.cantrips ?? [], slugs(true), spellcasting.cantripsKnown),
    spells: pick(guide.spells ?? [], slugs(false), spellCount),
  };
}

/** Display names of the suggested spells that are on offer. */
export function spellNames(options: CreationOptions, slugs: readonly string[]): string[] {
  const names = new Map(
    (options.spellcasting?.spellList ?? []).map((spell) => [spell.slug, spell.name]),
  );
  return slugs.map((slug) => names.get(slug) ?? slug);
}

/** How many class skills the draft must choose: some offered skills may already be granted. */
export function skillsToChoose(options: CreationOptions): number {
  const choosable = options.skillChoice.options.filter(
    (skill) => !options.grantedSkills.includes(skill),
  );
  return Math.min(options.skillChoice.count, choosable.length);
}

/** How many 1st-level spells the draft must choose. */
export function spellsToChoose(options: CreationOptions): number {
  const spellcasting = options.spellcasting;
  if (!spellcasting) return 0;
  const levelled = spellcasting.spellList.filter((spell) => spell.level > 0).length;
  return Math.min(spellcasting.maxSpells, levelled);
}
