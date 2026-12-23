"use client";

import { ABILITIES, ABILITY_LABELS, SKILL_LABELS, SKILLS } from "@epiquest/rules";
import type {
  Character,
  CharacterRoll,
  CharacterRollRequest,
  D20Mode,
  RollVisibility,
} from "@epiquest/schemas";
import { useEffect, useState } from "react";
import { signInThenBack } from "@/features/account";
import { ButtonLink } from "@/shared/components";
import { ApiError } from "@/shared/lib/http";
import { getCharacter, getRecentRolls, rollFromSheet, sheetPdfUrl } from "../api";
import { describeRoll, signed, VISIBILITY_LABELS } from "../roll-text";
import { LevelUpPanel } from "./LevelUpPanel";
import { LifePanel } from "./LifePanel";

const VISIBILITIES: RollVisibility[] = ["public", "private", "hidden"];
const D20_MODES: [D20Mode, string][] = [
  ["normal", "Normal"],
  ["advantage", "Advantage"],
  ["disadvantage", "Disadvantage"],
];
const PROFICIENCY_MARKS = { none: "", proficient: " (proficient)", expertise: " (expertise)" };

interface RollButtonProps {
  label: string;
  value: string;
  onRoll: () => void;
}

/** One button per roll: Enter or Space triggers it, like a click. */
function RollButton({ label, value, onRoll }: RollButtonProps) {
  return (
    <button
      type="button"
      onClick={onRoll}
      className="flex w-full justify-between gap-2 rounded border border-slate-400 px-2 py-1 text-left hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700"
    >
      <span>{label}</span> <span className="font-semibold">{value}</span>
    </button>
  );
}

/** Character sheet: each skill, saving throw or attack makes its roll on the server. */
export function CharacterSheet({ characterId }: { characterId: string }) {
  const [character, setCharacter] = useState<Character | null>(null);
  const [rolls, setRolls] = useState<CharacterRoll[]>([]);
  const [visibility, setVisibility] = useState<RollVisibility>("public");
  const [mode, setMode] = useState<D20Mode>("normal");
  const [announcement, setAnnouncement] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);

  useEffect(() => {
    getCharacter(characterId)
      .then(setCharacter)
      .catch((failure: unknown) => {
        if (failure instanceof ApiError && failure.status === 401) setNeedsSignIn(true);
        else setError("This character does not exist, or it is not yours.");
      });
    getRecentRolls(characterId)
      .then(setRolls)
      .catch(() => setRolls([]));
  }, [characterId]);

  async function roll(request: Pick<CharacterRollRequest, "kind" | "key">) {
    try {
      // Advantage applies to a single d20 roll: it goes back to "Normal" after each roll.
      const d20 = request.kind !== "damage";
      const result = await rollFromSheet(characterId, {
        ...request,
        visibility,
        mode: d20 ? mode : "normal",
      });
      if (d20) setMode("normal");
      setRolls((previous) => [result, ...previous].slice(0, 20));
      setAnnouncement(describeRoll(result));
    } catch {
      setAnnouncement("The roll failed. Try again.");
    }
  }

  if (needsSignIn)
    return (
      <div className="grid justify-items-start gap-3">
        <h1 className="text-3xl font-bold">Character sheet</h1>
        <p>Sign in with the account this character belongs to.</p>
        <ButtonLink href={signInThenBack(`/characters/${characterId}`)}>Sign in</ButtonLink>
      </div>
    );
  if (error) return <p role="alert">{error}</p>;
  if (!character) return <p>Loading character…</p>;
  const { statistics } = character;

  return (
    <article className="grid gap-8">
      <header>
        <h1 className="text-3xl font-bold">{character.name}</h1>
        <p lang="en">
          {character.species.name} · {character.class.name} {character.level}
          {character.subclass ? ` (${character.subclass.name})` : ""} · {character.background.name}
        </p>
        <a
          href={sheetPdfUrl(character.id)}
          download
          className="mt-2 inline-block font-semibold text-indigo-700 underline hover:text-indigo-900 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Export the sheet as PDF
        </a>
      </header>

      <fieldset>
        <legend className="font-semibold">Roll visibility</legend>
        <div className="mt-1 flex flex-wrap gap-4">
          {VISIBILITIES.map((item) => (
            <label key={item} className="flex items-center gap-2">
              <input
                type="radio"
                name="roll-visibility"
                checked={visibility === item}
                onChange={() => setVisibility(item)}
              />
              {VISIBILITY_LABELS[item]}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="font-semibold">Next d20 roll</legend>
        <div className="mt-1 flex flex-wrap gap-4">
          {D20_MODES.map(([item, label]) => (
            <label key={item} className="flex items-center gap-2">
              <input
                type="radio"
                name="roll-mode"
                checked={mode === item}
                onChange={() => setMode(item)}
              />
              {label}
            </label>
          ))}
        </div>
        <p className="mt-1 text-sm text-slate-700">
          Advantage: 2d20, the higher one counts. Goes back to "Normal" after the roll; no effect on
          damage.
        </p>
      </fieldset>

      <p
        role="status"
        aria-label="Roll result"
        className="min-h-6 rounded bg-slate-100 px-3 py-2 font-medium"
      >
        {announcement}
      </p>

      <section aria-labelledby="combat-title" className="grid gap-2">
        <h2 id="combat-title" className="text-2xl font-semibold">
          Combat
        </h2>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div>
            <dt className="text-sm text-slate-700">Armor Class</dt>
            <dd className="text-xl font-semibold">{statistics.armorClass}</dd>
          </div>
          <div>
            <dt className="text-sm text-slate-700">Hit points</dt>
            <dd className="text-xl font-semibold">
              {character.state.currentHitPoints} / {statistics.hitPointMaximum}
              {character.state.temporaryHitPoints > 0 &&
                ` (+${character.state.temporaryHitPoints} temporary)`}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-slate-700">Speed</dt>
            <dd className="text-xl font-semibold">{statistics.speed} feet</dd>
          </div>
          <div>
            <dt className="text-sm text-slate-700">Passive Perception</dt>
            <dd className="text-xl font-semibold">{statistics.passivePerception}</dd>
          </div>
        </dl>
        <div className="max-w-xs">
          <RollButton
            label="Initiative"
            value={signed(statistics.initiative)}
            onRoll={() => void roll({ kind: "initiative" })}
          />
        </div>
        {character.attacks.length > 0 && (
          <ul className="grid gap-2 sm:grid-cols-2">
            {character.attacks.map((attack) => (
              <li key={attack.slug} className="grid gap-1">
                <RollButton
                  label={`Attack: ${attack.name}`}
                  value={signed(attack.attackBonus)}
                  onRoll={() => void roll({ kind: "attack", key: attack.slug })}
                />
                <RollButton
                  label={`Damage: ${attack.name}`}
                  value={`${attack.damage} ${attack.damageType}`}
                  onRoll={() => void roll({ kind: "damage", key: attack.slug })}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="abilities-title">
        <h2 id="abilities-title" className="text-2xl font-semibold">
          Abilities and saving throws
        </h2>
        <ul className="mt-2 grid gap-3 sm:grid-cols-2">
          {ABILITIES.map((ability) => (
            <li key={ability} className="grid gap-1 rounded border border-slate-300 p-2">
              <p className="font-semibold">
                {ABILITY_LABELS[ability]} {statistics.abilityScores[ability]}
              </p>
              <RollButton
                label={`${ABILITY_LABELS[ability]} check`}
                value={signed(statistics.abilityModifiers[ability])}
                onRoll={() => void roll({ kind: "ability", key: ability })}
              />
              <RollButton
                label={`${ABILITY_LABELS[ability]} saving throw${PROFICIENCY_MARKS[statistics.savingThrows[ability].proficiency]}`}
                value={signed(statistics.savingThrows[ability].modifier)}
                onRoll={() => void roll({ kind: "save", key: ability })}
              />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="skills-title">
        <h2 id="skills-title" className="text-2xl font-semibold">
          Skills
        </h2>
        <ul className="mt-2 grid gap-1 sm:grid-cols-2">
          {SKILLS.map((skill) => (
            <li key={skill}>
              <RollButton
                label={`${SKILL_LABELS[skill]}${PROFICIENCY_MARKS[statistics.skills[skill].proficiency]}`}
                value={signed(statistics.skills[skill].modifier)}
                onRoll={() => void roll({ kind: "skill", key: skill })}
              />
            </li>
          ))}
        </ul>
      </section>

      {statistics.spellcasting && (
        <section aria-labelledby="spells-title">
          <h2 id="spells-title" className="text-2xl font-semibold">
            Spells
          </h2>
          <p>
            Spell save DC {statistics.spellcasting.saveDc}, spell attack{" "}
            {signed(statistics.spellcasting.attackBonus)}. Spell slots:{" "}
            {statistics.spellcasting.slots.slots
              .map((count, index) => `level ${index + 1}: ${count}`)
              .join(", ") || "none"}
            .
          </p>
          <ul lang="en" className="mt-1 list-disc pl-6">
            {[
              ...character.cantrips.map((spell) => ({ ...spell, level: 0 })),
              ...character.spells,
            ].map((spell) => (
              <li key={spell.slug}>
                {spell.name} <span>({spell.level === 0 ? "cantrip" : `level ${spell.level}`})</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="features-title">
        <h2 id="features-title" className="text-2xl font-semibold">
          Features
        </h2>
        <ul lang="en" className="mt-1 list-disc pl-6">
          {character.features.map((feature) => (
            <li key={`${feature.slug}-${feature.level}`}>
              {feature.name} <span>(level {feature.level})</span>
            </li>
          ))}
        </ul>
      </section>

      <LifePanel character={character} onChange={setCharacter} />

      <LevelUpPanel character={character} onChange={setCharacter} />

      <section aria-labelledby="rolls-title">
        <h2 id="rolls-title" className="text-2xl font-semibold">
          Recent rolls
        </h2>
        {rolls.length === 0 ? (
          <p>No rolls yet.</p>
        ) : (
          <ol className="mt-1 list-disc pl-6">
            {rolls.map((item) => (
              <li key={item.id}>
                {describeRoll(item)}{" "}
                <span className="text-slate-700">({VISIBILITY_LABELS[item.visibility]})</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </article>
  );
}
