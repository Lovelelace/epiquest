import { signed } from "@epiquest/character-guide";
import { SKILL_LABELS, SKILLS } from "@epiquest/rules";
import type { Character } from "@epiquest/schemas";
import { useLocalSearchParams } from "expo-router";
import {
  Alert,
  Body,
  Card,
  Disclosure,
  Facts,
  LoadError,
  Screen,
  SectionTitle,
  Title,
} from "../../../shared/components";
import { useLoaded } from "../../../shared/use-loaded";
import { getCharacter } from "../api";
import { StatisticsSummary } from "../components/StatisticsSummary";

/** A character's sheet, to read. */
export default function SheetScreen(): React.JSX.Element {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: character, error, retry } = useLoaded(id, getCharacter);
  return (
    <Screen hasHeader>
      {character ? (
        <Sheet character={character} />
      ) : error ? (
        <LoadError message={error} onRetry={retry} />
      ) : (
        <Alert title="Loading the character…" />
      )}
    </Screen>
  );
}

function Sheet({ character }: { character: Character }): React.JSX.Element {
  const { statistics, state, attacks, features, cantrips, spells } = character;
  const names = [character.species, character.class, character.subclass, character.background];
  const { money, inventory } = state;
  const coins = (["pp", "gp", "ep", "sp", "cp"] as const)
    .filter((coin) => money[coin] > 0)
    .map((coin) => `${money[coin]} ${coin}`);
  return (
    <>
      <Title>{character.name}</Title>
      <Body>
        {`Level ${character.level} · ${names.flatMap((item) => (item ? [item.name] : [])).join(" · ")}`}
      </Body>
      <Card>
        <SectionTitle>Hit points</SectionTitle>
        <Facts
          facts={[
            {
              label: "Current",
              value: `${state.currentHitPoints} of ${statistics.hitPointMaximum}`,
            },
            { label: "Temporary", value: String(state.temporaryHitPoints) },
            {
              label: "Hit dice",
              value: `${state.hitDiceRemaining} of ${statistics.hitDice.count} (d${statistics.hitDice.die})`,
            },
          ]}
        />
      </Card>
      <StatisticsSummary statistics={statistics} />
      {attacks.length > 0 ? (
        <Card>
          <SectionTitle>Attacks</SectionTitle>
          <Facts
            facts={attacks.map((attack) => ({
              label: attack.name,
              value: `${signed(attack.attackBonus)} to hit, ${attack.damage} ${attack.damageType}`,
            }))}
          />
        </Card>
      ) : null}
      <Card>
        <SectionTitle>Skills</SectionTitle>
        <Facts
          facts={SKILLS.map((skill) => {
            const { modifier, proficiency } = statistics.skills[skill];
            return {
              label: SKILL_LABELS[skill],
              value: `${signed(modifier)}${proficiency === "none" ? "" : ` (${proficiency})`}`,
            };
          })}
        />
      </Card>
      {cantrips.length + spells.length > 0 ? (
        <Card>
          <SectionTitle>Spells</SectionTitle>
          <Facts
            facts={[
              { label: "Cantrips", value: cantrips.map(({ name }) => name).join(", ") || "None" },
              ...groupByLevel(spells),
            ]}
          />
        </Card>
      ) : null}
      <Card>
        <SectionTitle>Equipment</SectionTitle>
        <Facts
          facts={[
            { label: "Money", value: coins.join(", ") || "None" },
            ...inventory.map(({ name, quantity, isEquipped }) => ({
              label: name,
              value: `× ${quantity}${isEquipped ? " (equipped)" : ""}`,
            })),
          ]}
        />
      </Card>
      <Card>
        <Disclosure label="Features">
          <Body>{features.map(({ name }) => name).join(", ") || "None"}</Body>
        </Disclosure>
      </Card>
    </>
  );
}

function groupByLevel(spells: Character["spells"]): { label: string; value: string }[] {
  const levels = [...new Set(spells.map(({ level }) => level))].sort((a, b) => a - b);
  return levels.map((level) => ({
    label: `Level ${level}`,
    value: spells.flatMap((spell) => (spell.level === level ? [spell.name] : [])).join(", "),
  }));
}
