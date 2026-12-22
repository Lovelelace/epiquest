import { ABILITIES, SKILL_LABELS } from "@epiquest/rules";
import type { CharacterDraft, CreationOptions, WizardStep } from "@epiquest/schemas";
import { ABILITY_NAMES, METHOD_NAMES } from "./abilities.js";

/** A line of the summary: a step and what was chosen there. */
export interface ReviewRow {
  step: WizardStep;
  /** The choice, or null when it is still missing. */
  value: string | null;
  lang?: string | undefined;
}

function list(values: readonly string[]): string | null {
  return values.length > 0 ? values.join(", ") : null;
}

/**
 * Every choice of the draft, step by step. `names` gives the SRD names of the origin's slugs.
 */
export function reviewRows(
  draft: CharacterDraft,
  options: CreationOptions | null,
  names: Record<string, string>,
): ReviewRow[] {
  const { choices } = draft;
  const origin = (slug: string | null) => (slug ? (names[slug] ?? slug) : null);
  const scores = choices.baseAbilityScores;
  const spellNames = new Map(
    (options?.spellcasting?.spellList ?? []).map((spell) => [spell.slug, spell.name]),
  );
  const skills = list(choices.chosenSkills.map((skill) => SKILL_LABELS[skill]));
  const expertise = list(choices.expertise.map((skill) => SKILL_LABELS[skill]));
  const equipment = options?.equipmentChoices.map(
    (choice, group) => choice.options[choices.equipment[group] ?? -1]?.label,
  );
  const spells = [...choices.cantrips, ...choices.spells].map(
    (slug) => spellNames.get(slug) ?? slug,
  );
  return [
    { step: "species", value: origin(choices.species), lang: "en" },
    { step: "class", value: origin(choices.class), lang: "en" },
    { step: "background", value: origin(choices.background), lang: "en" },
    {
      step: "abilities",
      value:
        scores && choices.abilityMethod
          ? `${METHOD_NAMES[choices.abilityMethod]}: ${ABILITIES.map(
              (ability) => `${ABILITY_NAMES[ability]} ${scores[ability]}`,
            ).join(", ")}`
          : null,
    },
    {
      step: "skills",
      value: skills && (expertise ? `${skills}. Expertise: ${expertise}` : skills),
    },
    {
      step: "equipment",
      value:
        equipment === undefined
          ? null
          : equipment.length === 0
            ? "Nothing to choose: the provided equipment only."
            : equipment.every(Boolean)
              ? equipment.join(", ")
              : null,
      lang: "en",
    },
    {
      step: "spells",
      value:
        options && !options.spellcasting ? "Your class casts no spells at level 1." : list(spells),
      lang: options?.spellcasting ? "en" : undefined,
    },
  ];
}
