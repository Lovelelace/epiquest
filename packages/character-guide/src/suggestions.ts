import {
  ABILITIES,
  type Ability,
  abilityModifier,
  POINT_BUY_BUDGET,
  POINT_BUY_COSTS,
  STANDARD_ARRAY,
  type Skill,
} from "@epiquest/rules";
import type { AbilityScores, CreationOptions, DraftChoices } from "@epiquest/schemas";
import type { ClassGuide } from "./class-guides.js";

/** The suggested items that are on offer, completed from the offer up to `count`. */
function pick<T>(suggested: readonly T[], offered: readonly T[], count: number): T[] {
  const chosen = suggested.filter((item) => offered.includes(item)).slice(0, count);
  for (const item of offered) {
    if (chosen.length >= count) break;
    if (!chosen.includes(item)) chosen.push(item);
  }
  return chosen;
}

/** How much each ability counts, by rank in the class's priority: the first one dominates. */
const RANK_WEIGHTS = [12, 6, 4, 2, 1, 0.5];

/**
 * Value of a set of final scores for a class: the weighted sum of the modifiers, plus a tiny
 * share of the raw scores so that, between equal modifiers, points go to the important
 * abilities (ready for the level 4 improvement).
 */
function buildValue(guide: ClassGuide, finals: Record<Ability, number>): number {
  return guide.abilityPriority.reduce((total, ability, rank) => {
    const weight = RANK_WEIGHTS[rank] ?? 0;
    return total + weight * (abilityModifier(finals[ability]) + finals[ability] / 1000);
  }, 0);
}

function withBonuses(
  base: AbilityScores,
  bonuses: Partial<Record<Ability, number>>,
): Record<Ability, number> {
  const finals = {} as Record<Ability, number>;
  for (const ability of ABILITIES) finals[ability] = base[ability] + (bonuses[ability] ?? 0);
  return finals;
}

/**
 * The strongest point buy for the class, species bonuses included.
 *
 * Each ability counts on its own in `buildValue`, so the best split is built ability by ability:
 * for each number of points left, the best score of this ability and what the next ones make of
 * the rest. Trying every split takes too long on a phone, at each change of the draft.
 */
export function strongestPointBuy(
  guide: ClassGuide,
  bonuses: Partial<Record<Ability, number>>,
): AbilityScores {
  const options = Object.entries(POINT_BUY_COSTS).map(([score, cost]) => [Number(score), cost]);
  /** Best scores of the abilities already seen, by number of points left for them. */
  let best = Array.from({ length: POINT_BUY_BUDGET + 1 }, () => ({
    value: 0,
    scores: {} as AbilityScores,
  }));
  for (const ability of [...ABILITIES].reverse()) {
    const weight = RANK_WEIGHTS[guide.abilityPriority.indexOf(ability)] ?? 0;
    best = best.map((_, left) => {
      let found = { value: -Infinity, scores: {} as AbilityScores };
      for (const [score, cost] of options as [number, number][]) {
        const rest = best[left - cost];
        if (!rest) continue;
        const final = score + (bonuses[ability] ?? 0);
        const value = rest.value + weight * (abilityModifier(final) + final / 1000);
        // A tiny margin: rounding must not decide between two equal splits.
        if (value > found.value + 1e-9) {
          found = { value, scores: { ...rest.scores, [ability]: score } };
        }
      }
      return found;
    });
  }
  return best[POINT_BUY_BUDGET]!.scores;
}

/** The strongest way to place fixed values (standard array or rolls), bonuses included. */
export function strongestAssignment(
  guide: ClassGuide,
  values: readonly number[],
  bonuses: Partial<Record<Ability, number>>,
): AbilityScores {
  let best: AbilityScores | null = null;
  let bestValue = -Infinity;
  const place = (remaining: number[], current: Partial<AbilityScores>) => {
    const ability = ABILITIES[Object.keys(current).length];
    if (!ability) {
      const scores = current as AbilityScores;
      const value = buildValue(guide, withBonuses(scores, bonuses));
      if (value > bestValue) {
        bestValue = value;
        best = { ...scores };
      }
      return;
    }
    remaining.forEach((value, index) => {
      if (remaining.indexOf(value) !== index) return; // same value already tried here
      place(
        remaining.filter((_, other) => other !== index),
        { ...current, [ability]: value },
      );
    });
  };
  place([...values], {});
  return best ?? suggestedScores(guide);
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
