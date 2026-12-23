import { spellsToChoose } from "@epiquest/character-guide";
import { type Skill, SKILL_LABELS } from "@epiquest/rules";
import type { CreationOptions } from "@epiquest/schemas";
import { Alert, Body, Card, CheckList, RadioList, SectionTitle } from "../../../shared/components";
import type { DraftEditor } from "../use-draft";

interface StepProps {
  editor: DraftEditor;
}

/** These steps depend on the origin: they wait for what it allows. */
function withOptions(
  { options }: DraftEditor,
  draw: (options: CreationOptions) => React.JSX.Element,
): React.JSX.Element {
  return options ? draw(options) : <Alert title="Loading what your class allows…" />;
}

/** Skills: only the ones the class offers and the character does not have yet. */
export function SkillsStep({ editor }: StepProps): React.JSX.Element {
  const { draft, update } = editor;
  return withOptions(editor, ({ grantedSkills, skillChoice, expertiseCount }) => {
    const { chosenSkills, expertise } = draft.choices;
    const toChoice = (skill: Skill) => ({ value: skill, label: SKILL_LABELS[skill] });
    const pick = (skills: readonly Skill[], values: string[]) =>
      skills.filter((skill) => values.includes(skill));
    const offered = skillChoice.options.filter((skill) => !grantedSkills.includes(skill));
    const proficient = [...grantedSkills, ...chosenSkills];
    return (
      <>
        <Card>
          <SectionTitle>Already yours</SectionTitle>
          <Body>
            {grantedSkills.map((skill) => SKILL_LABELS[skill]).join(", ") || "None"}
            {" (from your species and background)."}
          </Body>
        </Card>
        <CheckList
          legend="Class skills"
          hint={`Choose ${skillChoice.count}`}
          options={offered.map(toChoice)}
          selected={chosenSkills}
          max={skillChoice.count}
          onChange={(values) => update({ chosenSkills: pick(offered, values), expertise: [] })}
        />
        {expertiseCount > 0 ? (
          <CheckList
            legend="Expertise"
            hint={`Your proficiency bonus counts twice for ${expertiseCount} of your skills`}
            options={proficient.map(toChoice)}
            selected={expertise}
            max={expertiseCount}
            onChange={(values) => update({ expertise: pick(proficient, values) })}
          />
        ) : null}
      </>
    );
  });
}

/** Starting equipment: what comes with the class, then one option per choice. */
export function EquipmentStep({ editor }: StepProps): React.JSX.Element {
  const { draft, update } = editor;
  return withOptions(editor, ({ fixedEquipment, equipmentChoices }) => {
    const chosen = draft.choices.equipment;
    const isComplete = chosen.length === equipmentChoices.length;
    return (
      <>
        <Card>
          <SectionTitle>Provided</SectionTitle>
          <Body>
            {fixedEquipment.map(({ name, quantity }) => `${quantity} × ${name}`).join(", ") ||
              "Nothing."}
          </Body>
        </Card>
        {equipmentChoices.map((choice, group) => (
          <RadioList
            key={choice.description}
            legend={`Choice ${group + 1} of ${equipmentChoices.length}`}
            options={choice.options.map(({ label }, index) => ({ value: String(index), label }))}
            value={isComplete ? String(chosen[group]) : null}
            onChange={(value) =>
              // The server keeps one option per choice: the others start on their first one.
              update({
                equipment: equipmentChoices.map((_, index) =>
                  index === group ? Number(value) : (chosen[index] ?? 0),
                ),
              })
            }
          />
        ))}
      </>
    );
  });
}

/** Cantrips and 1st-level spells of the class. */
export function SpellsStep({ editor }: StepProps): React.JSX.Element {
  const { draft, update } = editor;
  return withOptions(editor, (options) => {
    const spellcasting = options.spellcasting;
    const spellCount = spellsToChoose(options);
    if (!spellcasting || spellcasting.cantripsKnown + spellCount === 0) {
      return <Alert title="No spells to choose">Your class does not cast spells at level 1.</Alert>;
    }
    const spells = (isCantrip: boolean) =>
      spellcasting.spellList
        .filter(({ level }) => (level === 0) === isCantrip)
        .map(({ slug, name }) => ({ value: slug, label: name }));
    return (
      <>
        {spellcasting.cantripsKnown > 0 ? (
          <CheckList
            legend="Cantrips"
            hint={`Choose ${spellcasting.cantripsKnown}`}
            options={spells(true)}
            selected={draft.choices.cantrips}
            max={spellcasting.cantripsKnown}
            onChange={(cantrips) => update({ cantrips })}
          />
        ) : null}
        {spellCount > 0 ? (
          <CheckList
            legend="1st-level spells"
            hint={`Choose ${spellCount}`}
            options={spells(false)}
            selected={draft.choices.spells}
            max={spellCount}
            onChange={(chosen) => update({ spells: chosen })}
          />
        ) : null}
      </>
    );
  });
}
