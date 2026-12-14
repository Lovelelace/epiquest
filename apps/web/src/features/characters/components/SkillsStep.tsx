"use client";

import type { Skill } from "@epiquest/rules";
import type { CharacterDraft, DraftChoices } from "@epiquest/schemas";
import { SKILL_NAMES } from "../skill-names";
import { useCreationOptions } from "../use-creation-options";
import { CheckboxGroup } from "./CheckboxGroup";

interface SkillsStepProps {
  draft: CharacterDraft;
  update: (choices: Partial<DraftChoices>) => void;
}

/** Skills step: only the skills offered by the class can be checked. */
export function SkillsStep({ draft, update }: SkillsStepProps) {
  const { options, error } = useCreationOptions(draft.id, "skills");
  if (error) return <p role="alert">{error}</p>;
  if (!options) return <p>Loading skills…</p>;
  const granted = options.grantedSkills;
  const choosable = options.skillChoice.options.filter((skill) => !granted.includes(skill));
  const proficient: Skill[] = [...granted, ...draft.choices.chosenSkills];
  return (
    <div className="grid gap-6">
      <section aria-labelledby="granted-skills">
        <h3 id="granted-skills" className="text-lg font-semibold">
          Skills already proficient (species and background)
        </h3>
        <p>
          {granted.length > 0 ? granted.map((skill) => SKILL_NAMES[skill]).join(", ") : "None."}
        </p>
      </section>
      <CheckboxGroup
        legend="Class skills"
        hint={`Choose ${options.skillChoice.count} skills`}
        options={choosable.map((skill) => ({ value: skill, label: SKILL_NAMES[skill] }))}
        selected={draft.choices.chosenSkills}
        max={options.skillChoice.count}
        onChange={(chosen) => update({ chosenSkills: chosen as Skill[], expertise: [] })}
      />
      {options.expertiseCount > 0 && (
        <CheckboxGroup
          legend="Expertise"
          hint={`Double the proficiency bonus of ${options.expertiseCount} proficient skills`}
          options={proficient.map((skill) => ({ value: skill, label: SKILL_NAMES[skill] }))}
          selected={draft.choices.expertise}
          max={options.expertiseCount}
          onChange={(expertise) => update({ expertise: expertise as Skill[] })}
        />
      )}
    </div>
  );
}
