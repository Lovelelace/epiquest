import {
  ABILITY_NAMES,
  type ImprovementMode,
  improvementBonuses,
  maxSpellsAfterLevelUp,
  refusalDetails,
} from "@epiquest/character-guide";
import {
  ABILITIES,
  type Ability,
  MAX_SUPPORTED_LEVEL,
  SKILL_LABELS,
  SKILLS,
} from "@epiquest/rules";
import type { Character, LevelUpOptions, LevelUpRequest } from "@epiquest/schemas";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ApiError, errorMessage } from "../../../shared/api";
import {
  Alert,
  Body,
  Button,
  Card,
  CheckList,
  LoadError,
  RadioList,
  Screen,
  SectionTitle,
  Segments,
  Title,
} from "../../../shared/components";
import { useLoaded } from "../../../shared/use-loaded";
import { getCharacter, getLevelUpOptions, levelUp } from "../api";

/** The next level: what it brings, and what to choose. */
export default function LevelUpScreen(): React.JSX.Element {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, retry } = useLoaded(id, loadLevelUp);
  if (data?.options)
    return <LevelUpForm key={id} character={data.character} options={data.options} />;
  return (
    <Screen hasHeader>
      {error ? (
        <LoadError message={error} onRetry={retry} />
      ) : (
        <Alert
          title={
            data
              ? `Level ${MAX_SUPPORTED_LEVEL} is the highest supported level.`
              : "Loading the next level…"
          }
        />
      )}
    </Screen>
  );
}

async function loadLevelUp(id: string) {
  const character = await getCharacter(id);
  const options = character.level < MAX_SUPPORTED_LEVEL ? await getLevelUpOptions(id) : null;
  return { character, options };
}

function LevelUpForm({
  character,
  options,
}: {
  character: Character;
  options: LevelUpOptions;
}): React.JSX.Element {
  const router = useRouter();
  const [hitPointMethod, setHitPointMethod] = useState<"average" | "roll">("average");
  const [subclass, setSubclass] = useState<string | null>(null);
  const [mode, setMode] = useState<ImprovementMode>("single");
  const [first, setFirst] = useState<Ability>("str");
  const [second, setSecond] = useState<Ability>("dex");
  const [expertise, setExpertise] = useState<string[]>([]);
  const [cantrips, setCantrips] = useState<string[]>([]);
  const [spells, setSpells] = useState(() => character.spells.map((spell) => spell.slug));
  const [failure, setFailure] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [leveled, setLeveled] = useState<Character | null>(null);

  const { spellcasting, abilityScores, skills } = character.statistics;
  const improvements = options.abilityScoreImprovement
    ? improvementBonuses(mode, first, second)
    : [];
  const maxSpells = maxSpellsAfterLevelUp(character, options, improvements);
  const known = new Set(character.cantrips.map((spell) => spell.slug));

  async function submit() {
    const request: LevelUpRequest = {
      hitPointMethod,
      ...(subclass ? { subclass } : {}),
      abilityScoreImprovement: improvements,
      expertise: SKILLS.filter((skill) => expertise.includes(skill)),
      cantrips,
      ...(spellcasting ? { spells } : {}),
    };
    setFailure("");
    setIsSaving(true);
    try {
      setLeveled(await levelUp(character.id, request));
    } catch (error) {
      const details = error instanceof ApiError ? refusalDetails(error.details) : "";
      setFailure(`${errorMessage(error)} ${details}`.trim());
    } finally {
      setIsSaving(false);
    }
  }

  if (leveled) {
    const gained = leveled.statistics.hitPointMaximum - character.statistics.hitPointMaximum;
    return (
      <Screen hasHeader>
        <Alert tone="success" title={`${leveled.name} reaches level ${leveled.level}!`}>
          {`+${gained} hit points: ${leveled.statistics.hitPointMaximum} in total.`}
        </Alert>
        <Button label="Back to the sheet" onPress={() => router.back()} />
      </Screen>
    );
  }

  const abilityList = (
    legend: string,
    abilities: readonly Ability[],
    value: Ability,
    choose: (ability: Ability) => void,
  ) => (
    <RadioList
      legend={legend}
      options={abilities.map((ability) => ({
        value: ability,
        label: `${ABILITY_NAMES[ability]} (${abilityScores[ability]})`,
      }))}
      value={value}
      onChange={(chosen) => choose(ABILITIES.find((ability) => ability === chosen) ?? value)}
    />
  );

  return (
    <Screen
      hasHeader
      footer={
        <>
          {failure ? <Alert tone="error" title={failure} /> : null}
          <Button
            label={isSaving ? "Leveling up…" : `Advance to level ${options.nextLevel}`}
            busy={isSaving}
            onPress={() => void submit()}
          />
        </>
      }
    >
      <Title>{`${character.name}, level ${options.nextLevel}`}</Title>
      <Card>
        <SectionTitle>New features</SectionTitle>
        <Body>
          {options.features.map((feature) => feature.name).join(", ") || "No new class feature."}
        </Body>
      </Card>
      <RadioList
        legend="Hit points gained"
        options={[
          {
            value: "average",
            label: `Average: ${options.averageHitPoints}`,
            description: "Plus your Constitution modifier.",
          },
          {
            value: "roll",
            label: `Roll 1d${options.hitDie}`,
            description: "Plus your Constitution modifier. Rolled by the server.",
          },
        ]}
        value={hitPointMethod}
        onChange={(value) => setHitPointMethod(value === "roll" ? "roll" : "average")}
      />
      {options.subclassOptions.length > 0 ? (
        <RadioList
          legend="Subclass"
          options={options.subclassOptions.map(({ slug, name }) => ({ value: slug, label: name }))}
          value={subclass}
          onChange={setSubclass}
        />
      ) : null}
      {options.abilityScoreImprovement ? (
        <>
          <Segments
            legend="Ability Score Improvement"
            segments={[
              { value: "single", label: "+2 to one" },
              { value: "pair", label: "+1 to two" },
            ]}
            value={mode}
            onChange={setMode}
          />
          {abilityList(
            mode === "single" ? "Ability" : "First ability",
            ABILITIES,
            first,
            (next) => {
              // The two abilities stay different.
              if (next === second) setSecond(first);
              setFirst(next);
            },
          )}
          {mode === "pair"
            ? abilityList(
                "Second ability",
                ABILITIES.filter((ability) => ability !== first),
                second,
                setSecond,
              )
            : null}
        </>
      ) : null}
      {options.expertiseCount > 0 ? (
        <CheckList
          legend="Expertise"
          hint="Your proficiency bonus counts twice"
          options={SKILLS.filter((skill) => skills[skill].proficiency === "proficient").map(
            (skill) => ({ value: skill, label: SKILL_LABELS[skill] }),
          )}
          selected={expertise}
          max={options.expertiseCount}
          onChange={setExpertise}
        />
      ) : null}
      {options.newCantrips > 0 ? (
        <CheckList
          legend="New cantrips"
          hint="Choose your new cantrips"
          options={options.spellList
            .filter((spell) => spell.level === 0 && !known.has(spell.slug))
            .map((spell) => ({ value: spell.slug, label: spell.name }))}
          selected={cantrips}
          max={options.newCantrips}
          onChange={setCantrips}
        />
      ) : null}
      {spellcasting && maxSpells > 0 ? (
        <CheckList
          legend="Known or prepared spells"
          hint={`Spells available at level ${options.nextLevel}`}
          options={options.spellList
            .filter((spell) => spell.level > 0)
            .map((spell) => ({
              value: spell.slug,
              label: spell.name,
              description: `Level ${spell.level}`,
            }))}
          selected={spells}
          max={maxSpells}
          onChange={setSpells}
        />
      ) : null}
    </Screen>
  );
}
