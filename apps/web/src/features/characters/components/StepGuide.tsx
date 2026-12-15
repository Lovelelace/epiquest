"use client";

import { ABILITIES } from "@epiquest/rules";
import type {
  CharacterDraft,
  CharacterDraftUpdate,
  CreationOptions,
  WizardStep,
} from "@epiquest/schemas";
import { ABILITY_NAMES } from "../abilities";
import { type ClassGuide, classGuide, DIFFICULTY_NAMES } from "../class-guides";
import { SKILL_NAMES } from "../skill-names";
import {
  spellNames,
  spellsToChoose,
  suggestedEquipment,
  suggestedScores,
  suggestedSkills,
  suggestedSpells,
} from "../suggestions";

/** Why each step matters, and tips for players new to the game. */
const STEP_GUIDES: Record<WizardStep, { why: string; tips: string[] }> = {
  species: {
    why: "Your species gives ability score bonuses, a speed and traits such as darkvision. It matters less than the class: any species can play any class.",
    tips: [
      "A bonus to your class's main ability makes the first levels easier, but it is never required.",
      "Some species have subspecies (for example Elf, then High Elf): choose one to continue.",
      "New to the game? Start from a ready-made character above, then change what you like.",
    ],
  },
  class: {
    why: "The class is your biggest choice: it decides what you do in a fight and outside it, your hit points and your spells.",
    tips: [
      "Fighter, barbarian, rogue and paladin are the simplest to start with.",
      "Cleric, druid and wizard cast many spells: more to read, more options at the table.",
      "Changing the class later clears the skills, spells and equipment, which depend on it.",
    ],
  },
  background: {
    why: "Your background tells what your character did before adventuring. It gives two skills, a few items and ideas for role-play.",
    tips: ["The SRD has one background, the acolyte: it adds Insight and Religion."],
  },
  abilities: {
    why: "The six scores say what your character is good at. Every roll uses one of them: put the highest where your class needs it.",
    tips: [
      "The standard array is the quickest method and is always balanced.",
      "Constitution adds hit points: it helps every class survive.",
      "A modifier goes up by 1 every 2 points: 14 and 15 both give +2.",
    ],
  },
  skills: {
    why: "Skills are what your character is trained in: you add your proficiency bonus (+2 at level 1) to those checks.",
    tips: [
      "Perception is the most rolled skill in most games.",
      "Pick skills that use your best abilities: they get the highest bonus.",
    ],
  },
  equipment: {
    why: "Your starting equipment gives your attacks and your Armor Class. Each choice offers one of several options.",
    tips: [
      "Heavy weapons and armor need Strength; finesse and ranged weapons use Dexterity.",
      "Not sure? The suggested options match the scores your class relies on.",
    ],
  },
  spells: {
    why: "Cantrips can be cast as often as you like. 1st-level spells use spell slots, which come back after a long rest.",
    tips: [
      "Take at least one cantrip that deals damage: it is your basic attack.",
      "A spell that protects or heals the group is always welcome.",
    ],
  },
  summary: {
    why: "Check every choice before creating the character. Afterwards, changes go through the character sheet and leveling up.",
    tips: [
      "Every line of the list has a Change button that reopens its step.",
      "The statistics below are computed by the rules engine from your choices.",
    ],
  },
};

interface Suggestion {
  /** What is suggested, in words. */
  text: string;
  /** Button text: says what clicking does. */
  action: string;
  updates: CharacterDraftUpdate[];
}

function suggestionFor(
  step: WizardStep,
  guide: ClassGuide,
  options: CreationOptions | null,
): Suggestion | null {
  const forClass = `For a ${guide.name.toLowerCase()}`;
  if (step === "abilities") {
    const scores = suggestedScores(guide);
    return {
      text: `${guide.abilityReason} Suggested (standard array): ${ABILITIES.map(
        (ability) => `${ABILITY_NAMES[ability]} ${scores[ability]}`,
      ).join(", ")}.`,
      action: "Use the suggested scores",
      updates: [
        { choices: { abilityMethod: "standard-array" } },
        { choices: { baseAbilityScores: scores } },
      ],
    };
  }
  if (!options) return null;
  if (step === "skills") {
    const choice = suggestedSkills(guide, options);
    const expertise = choice.expertise.length
      ? ` Expertise: ${choice.expertise.map((skill) => SKILL_NAMES[skill]).join(", ")}.`
      : "";
    return {
      text: `${forClass}: ${choice.chosenSkills.map((skill) => SKILL_NAMES[skill]).join(", ")}.${expertise}`,
      action: "Choose the suggested skills",
      updates: [{ choices: choice }],
    };
  }
  if (step === "equipment" && options.equipmentChoices.length > 0) {
    const equipment = suggestedEquipment(guide, options);
    const labels = options.equipmentChoices.map(
      (choice, group) => choice.options[equipment[group] ?? 0]?.label ?? "",
    );
    return {
      text: `${forClass}: ${labels.join("; ")}.`,
      action: "Choose the suggested equipment",
      updates: [{ choices: { equipment } }],
    };
  }
  if (step === "spells" && options.spellcasting) {
    const spells = suggestedSpells(guide, options, spellsToChoose(options));
    if (spells.cantrips.length + spells.spells.length === 0) return null;
    return {
      text: `${forClass}: ${spellNames(options, [...spells.cantrips, ...spells.spells]).join(", ")}.`,
      action: "Choose the suggested spells",
      updates: [{ choices: spells }],
    };
  }
  return null;
}

interface StepGuideProps {
  step: WizardStep;
  draft: CharacterDraft;
  options: CreationOptions | null;
  apply: (updates: CharacterDraftUpdate[], message: string) => void;
}

/**
 * Why the step matters, advice for the chosen class and a one-click suggestion. The
 * suggestion fills the step's choices, which stay visible and editable below.
 */
export function StepGuide({ step, draft, options, apply }: StepGuideProps) {
  const guide = STEP_GUIDES[step];
  const chosenClass = classGuide(draft.choices.class);
  const suggestion = chosenClass ? suggestionFor(step, chosenClass, options) : null;
  const titleId = `guide-${step}`;
  return (
    <div
      role="group"
      aria-labelledby={titleId}
      className="grid gap-2 rounded border border-slate-300 bg-slate-50 p-4 text-slate-900"
    >
      <h3 id={titleId} className="font-semibold">
        Why this step matters
      </h3>
      <p>{guide.why}</p>
      {step === "class" && chosenClass && (
        <p>
          <strong>{chosenClass.name}:</strong> {chosenClass.summary}{" "}
          <span className="font-medium">{DIFFICULTY_NAMES[chosenClass.difficulty]}.</span>
        </p>
      )}
      {suggestion && (
        <div className="grid gap-2 border-t border-slate-300 pt-2">
          <p>
            <strong>Suggestion.</strong> {suggestion.text}
          </p>
          <div>
            <button
              type="button"
              className="rounded border border-blue-800 bg-white px-3 py-1 text-blue-800 hover:bg-blue-50"
              onClick={() =>
                apply(suggestion.updates, "Suggestion applied: check the choices below.")
              }
            >
              {suggestion.action}
            </button>
          </div>
        </div>
      )}
      <details>
        <summary className="cursor-pointer font-medium text-blue-800">Tips for new players</summary>
        <ul className="mt-1 list-disc pl-6">
          {guide.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}
