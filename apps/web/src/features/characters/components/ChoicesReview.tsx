"use client";

import { ABILITIES } from "@epiquest/rules";
import type { CharacterDraft, CreationOptions, WizardStep } from "@epiquest/schemas";
import { useEffect, useState } from "react";
import { ABILITY_NAMES, METHOD_NAMES } from "../abilities";
import { listOptions, type OriginEntity } from "../api";
import { SKILL_NAMES } from "../skill-names";
import { WIZARD_STEPS } from "./wizard-steps";

interface ChoicesReviewProps {
  draft: CharacterDraft;
  options: CreationOptions | null;
  goTo: (step: WizardStep) => void;
}

interface ReviewRow {
  step: WizardStep;
  /** The choice, or null when it is still missing. */
  value: string | null;
  lang?: string | undefined;
}

const ORIGINS: { step: WizardStep; entity: OriginEntity }[] = [
  { step: "species", entity: "species" },
  { step: "class", entity: "classes" },
  { step: "background", entity: "backgrounds" },
];

/** SRD names of the chosen species, class and background. */
function useOriginNames(draft: CharacterDraft): Record<string, string> {
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    let isCurrent = true;
    Promise.all(ORIGINS.map(({ entity }) => listOptions(entity).catch(() => [])))
      .then((lists) => {
        if (!isCurrent) return;
        setNames(Object.fromEntries(lists.flat().map((option) => [option.slug, option.name])));
      })
      .catch(() => undefined);
    return () => {
      isCurrent = false;
    };
  }, [draft.id]);
  return names;
}

function list(values: readonly string[]): string | null {
  return values.length > 0 ? values.join(", ") : null;
}

function reviewRows(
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
  const skills = list(choices.chosenSkills.map((skill) => SKILL_NAMES[skill]));
  const expertise = list(choices.expertise.map((skill) => SKILL_NAMES[skill]));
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

/**
 * Every choice made in the earlier steps, each with a "Change" button that reopens its step
 * (GOV.UK "Check answers" pattern, WCAG 3.3.4 technique G98).
 */
export function ChoicesReview({ draft, options, goTo }: ChoicesReviewProps) {
  const names = useOriginNames(draft);
  const rows = reviewRows(draft, options, names);
  return (
    <section aria-labelledby="choices-review-title" className="grid gap-2">
      <h3 id="choices-review-title" className="text-lg font-semibold">
        Check your choices
      </h3>
      <p className="text-slate-700">
        Nothing is final until you create the character: change any step from here.
      </p>
      <dl className="divide-y divide-slate-300 border-y border-slate-300">
        {rows.map((row) => {
          const step = WIZARD_STEPS.find((item) => item.id === row.step);
          const missing = step?.missing(draft, options) ?? null;
          return (
            <div key={row.step} className="grid gap-1 py-2 sm:grid-cols-[10rem_1fr_auto] sm:gap-4">
              <dt className="font-semibold">{step?.label}</dt>
              <dd>
                {row.value && <span lang={row.lang}>{row.value}</span>}
                {missing && (
                  <span className="block font-medium text-red-800">
                    <span aria-hidden="true">⚠ </span>
                    {missing}
                  </span>
                )}
              </dd>
              <dd>
                <button
                  type="button"
                  className="rounded px-2 py-1 text-blue-800 underline hover:bg-blue-50"
                  onClick={() => goTo(row.step)}
                >
                  Change <span className="sr-only">{step?.label.toLowerCase()}</span>
                </button>
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
