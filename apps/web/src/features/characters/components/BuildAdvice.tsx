"use client";

import { abilityModifier, STANDARD_ARRAY } from "@epiquest/rules";
import type {
  AbilityScores,
  CharacterDraft,
  CharacterDraftUpdate,
  CreationOptions,
  WizardStep,
} from "@epiquest/schemas";
import type { ReactNode } from "react";
import { ABILITY_NAMES } from "../abilities";
import { type ClassGuide, classGuide } from "../class-guides";
import {
  BEST_SPECIES,
  CLASS_RANKING,
  EQUIPMENT_REASONS,
  SKILL_REASONS,
  SPELL_REASONS,
  TIER_NAMES,
} from "../meta-advice";
import { bonusesFrom } from "../presets";
import { SKILL_NAMES } from "../skill-names";
import {
  spellNames,
  spellsToChoose,
  strongestAssignment,
  strongestPointBuy,
  suggestedEquipment,
  suggestedSkills,
  suggestedSpells,
} from "../suggestions";

interface Advice {
  /** One sentence: what to pick. */
  headline: string;
  /** Each pick with the reason it is strong. */
  reasons: { pick: string; reason: string; lang?: string }[];
  action?: { label: string; updates: CharacterDraftUpdate[] };
  /** Applies a whole build instead of updates. */
  build?: { label: string; species: string };
  extra?: ReactNode;
}

function signed(value: number): string {
  return value >= 0 ? `+${value}` : `−${Math.abs(value)}`;
}

function scoreReasons(
  guide: ClassGuide,
  scores: AbilityScores,
  options: CreationOptions | null,
): Advice["reasons"] {
  const bonuses = options ? bonusesFrom(options) : {};
  return guide.abilityPriority.map((ability) => {
    const final = scores[ability] + (bonuses[ability] ?? 0);
    const bonus = bonuses[ability] ? ` (${scores[ability]} + ${bonuses[ability]} species)` : "";
    return {
      pick: `${ABILITY_NAMES[ability]} ${final}${bonus}`,
      reason: `modifier ${signed(abilityModifier(final))}`,
    };
  });
}

function abilitiesAdvice(
  guide: ClassGuide,
  draft: CharacterDraft,
  options: CreationOptions | null,
): Advice {
  const bonuses = options ? bonusesFrom(options) : {};
  const method = draft.choices.abilityMethod;
  if (method === "standard-array" || (method === "rolled" && draft.abilityRolls)) {
    const values =
      method === "rolled"
        ? (draft.abilityRolls ?? []).map((roll) => roll.total)
        : [...STANDARD_ARRAY];
    const scores = strongestAssignment(guide, values, bonuses);
    return {
      headline: `${guide.abilityReason} The strongest placement of your values, species bonuses included:`,
      reasons: scoreReasons(guide, scores, options),
      action: {
        label: "Use the strongest placement",
        updates: [{ choices: { baseAbilityScores: scores } }],
      },
    };
  }
  const scores = strongestPointBuy(guide, bonuses);
  return {
    headline: `${guide.abilityReason} Point buy gives the strongest scores: it can always match the standard array, and usually beats it by making species bonuses land on even scores. Best split for your build:`,
    reasons: scoreReasons(guide, scores, options),
    action: {
      label: "Use the strongest point buy",
      updates:
        method === "point-buy"
          ? [{ choices: { baseAbilityScores: scores } }]
          : [
              { choices: { abilityMethod: "point-buy" } },
              { choices: { baseAbilityScores: scores } },
            ],
    },
  };
}

function adviceFor(
  step: WizardStep,
  draft: CharacterDraft,
  options: CreationOptions | null,
): Advice | null {
  const chosenClass = draft.choices.class;
  const guide = classGuide(chosenClass);
  const best = chosenClass ? BEST_SPECIES[chosenClass] : undefined;

  if (step === "species") {
    if (guide && best) {
      return {
        headline: `The strongest species for a ${guide.name.toLowerCase()} is the ${best.name}.`,
        reasons: [{ pick: best.name, reason: best.reason, lang: "en" }],
        ...(draft.choices.species === best.species
          ? {}
          : {
              action: {
                label: `Choose ${best.name}`,
                updates: [{ choices: { species: best.species } }],
              },
            }),
      };
    }
    return {
      headline:
        "The strongest species depends on your class: it should raise the class's main ability.",
      reasons: Object.entries(BEST_SPECIES).map(([slug, item]) => ({
        pick: `${classGuide(slug)?.name ?? slug}: ${item.name}`,
        reason: item.reason,
      })),
    };
  }

  if (step === "class") {
    const ranking = CLASS_RANKING.map((item) => ({
      pick: `${TIER_NAMES[item.tier]}: ${classGuide(item.slug)?.name ?? item.slug}`,
      reason: item.reason,
    }));
    if (!guide || !best || !chosenClass) {
      return {
        headline: "Class ranking for levels 1 to 5, strongest first:",
        reasons: ranking,
      };
    }
    const tier = CLASS_RANKING.find((item) => item.slug === chosenClass)?.tier;
    return {
      headline: `The ${guide.name.toLowerCase()} is in the "${tier ? TIER_NAMES[tier] : "Playable"}" tier. The strongest ${guide.name.toLowerCase()} build is a ${best.name} with the optimized point buy and the picks below. Class ranking for levels 1 to 5:`,
      reasons: ranking,
      build: {
        label: `Apply the strongest ${guide.name.toLowerCase()} build`,
        species: best.species,
      },
    };
  }

  if (!guide) return null;
  if (step === "abilities") return abilitiesAdvice(guide, draft, options);
  if (!options) return null;

  if (step === "skills") {
    const choice = suggestedSkills(guide, options);
    return {
      headline: `The strongest skills for a ${guide.name.toLowerCase()}:`,
      reasons: [
        ...choice.chosenSkills.map((skill) => ({
          pick: SKILL_NAMES[skill],
          reason: SKILL_REASONS[skill],
        })),
        ...choice.expertise.map((skill) => ({
          pick: `Expertise: ${SKILL_NAMES[skill]}`,
          reason: `doubles your bonus: ${SKILL_REASONS[skill]}`,
        })),
      ],
      action: { label: "Choose the strongest skills", updates: [{ choices: choice }] },
    };
  }

  if (step === "equipment" && options.equipmentChoices.length > 0) {
    const equipment = suggestedEquipment(guide, options);
    return {
      headline: EQUIPMENT_REASONS[chosenClass ?? ""] ?? "The strongest options for your class:",
      reasons: options.equipmentChoices.map((choice, group) => ({
        pick: choice.options[equipment[group] ?? 0]?.label ?? "",
        reason: choice.description,
        lang: "en",
      })),
      action: { label: "Choose the strongest equipment", updates: [{ choices: { equipment } }] },
    };
  }

  if (step === "spells" && options.spellcasting) {
    const spells = suggestedSpells(guide, options, spellsToChoose(options));
    const slugs = [...spells.cantrips, ...spells.spells];
    if (slugs.length === 0) return null;
    const names = spellNames(options, slugs);
    return {
      headline: `The strongest spells for a ${guide.name.toLowerCase()}:`,
      reasons: slugs.map((slug, index) => ({
        pick: names[index] ?? slug,
        reason: SPELL_REASONS[slug] ?? "a solid pick for your class",
        lang: "en",
      })),
      action: { label: "Choose the strongest spells", updates: [{ choices: spells }] },
    };
  }
  return null;
}

interface BuildAdviceProps {
  step: WizardStep;
  draft: CharacterDraft;
  options: CreationOptions | null;
  apply: (updates: CharacterDraftUpdate[], message: string) => void;
  applyBuild: (species: string) => void;
}

/**
 * The strongest choice for the step ("meta"), with the reason for each pick and a button that
 * applies it. Choices stay visible and editable below.
 */
export function BuildAdvice({ step, draft, options, apply, applyBuild }: BuildAdviceProps) {
  const advice = adviceFor(step, draft, options);
  if (!advice) return null;
  return (
    <div className="grid gap-2 border-t border-slate-300 pt-2">
      <h4 className="font-semibold">Strongest choice</h4>
      <p>{advice.headline}</p>
      <ul className="list-disc pl-6">
        {advice.reasons.map((item) => (
          <li key={item.pick}>
            <strong lang={item.lang}>{item.pick}</strong>: {item.reason}
          </li>
        ))}
      </ul>
      {(advice.action || advice.build) && (
        <div className="flex flex-wrap gap-2">
          {advice.action && (
            <button
              type="button"
              className="rounded border border-blue-800 bg-white px-3 py-1 text-blue-800 hover:bg-blue-50"
              onClick={() =>
                advice.action &&
                apply(advice.action.updates, "Strongest choice applied: check the choices below.")
              }
            >
              {advice.action.label}
            </button>
          )}
          {advice.build && (
            <button
              type="button"
              className="rounded bg-blue-800 px-3 py-1 text-white hover:bg-blue-900"
              onClick={() => advice.build && applyBuild(advice.build.species)}
            >
              {advice.build.label}
            </button>
          )}
        </div>
      )}
      <p className="text-sm text-slate-700">
        Community consensus for levels 1 to 5 with the SRD options: every class and species is
        playable, pick what you enjoy.
      </p>
    </div>
  );
}
