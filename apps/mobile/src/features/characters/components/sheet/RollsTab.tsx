import {
  ABILITY_NAMES,
  describeRoll,
  PROFICIENCY_MARKS,
  signed,
  VISIBILITY_LABELS,
} from "@epiquest/character-guide";
import { ABILITIES, SKILL_LABELS, SKILLS } from "@epiquest/rules";
import { Body, Card, Disclosure, SectionTitle } from "../../../../shared/components";
import type { SheetTabProps } from "../../use-sheet";
import { RollOptions, RollRow } from "./RollRow";

/** Every d20 of the sheet: skills, abilities and saving throws, and the last rolls. */
export function RollsTab({ character, sheet }: SheetTabProps): React.JSX.Element {
  const { statistics } = character;
  return (
    <>
      <RollOptions sheet={sheet} />
      <Card>
        <SectionTitle>Skills</SectionTitle>
        {SKILLS.map((skill) => {
          const { modifier, proficiency } = statistics.skills[skill];
          return (
            <RollRow
              key={skill}
              label={`${SKILL_LABELS[skill]}${PROFICIENCY_MARKS[proficiency]}`}
              value={signed(modifier)}
              sheet={sheet}
              kind="skill"
              rollKey={skill}
            />
          );
        })}
      </Card>
      <Card>
        <SectionTitle>Saving throws</SectionTitle>
        {ABILITIES.map((ability) => {
          const { modifier, proficiency } = statistics.savingThrows[ability];
          return (
            <RollRow
              key={ability}
              label={`${ABILITY_NAMES[ability]} save${PROFICIENCY_MARKS[proficiency]}`}
              value={signed(modifier)}
              sheet={sheet}
              kind="save"
              rollKey={ability}
            />
          );
        })}
      </Card>
      <Card>
        <SectionTitle>Ability checks</SectionTitle>
        {ABILITIES.map((ability) => (
          <RollRow
            key={ability}
            label={`${ABILITY_NAMES[ability]} ${statistics.abilityScores[ability]}`}
            value={signed(statistics.abilityModifiers[ability])}
            sheet={sheet}
            kind="ability"
            rollKey={ability}
          />
        ))}
      </Card>
      <Card>
        <Disclosure label="Recent rolls">
          {sheet.rolls.length === 0 ? <Body>No rolls yet.</Body> : null}
          {sheet.rolls.map((roll) => (
            <Body key={roll.id}>
              {`${describeRoll(roll)} (${VISIBILITY_LABELS[roll.visibility]})`}
            </Body>
          ))}
        </Disclosure>
      </Card>
    </>
  );
}
