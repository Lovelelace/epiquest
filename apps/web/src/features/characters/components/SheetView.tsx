import { ABILITIES, ABILITY_LABELS, SKILL_LABELS, SKILLS } from "@epiquest/rules";
import type { Character } from "@epiquest/schemas";
import type { ReactNode } from "react";
import { Card, SectionTitle } from "@/shared/components";
import { signed } from "../roll-text";

/** A character sheet to read only: what the other members of a game see of it. */
export function SheetView({ character }: { character: Character }): React.JSX.Element {
  const { statistics, state } = character;
  const spells = [
    ...character.cantrips.map((spell) => ({ ...spell, level: 0 })),
    ...character.spells,
  ];
  return (
    <div className="grid gap-6">
      <Section title="Combat">
        <Facts
          facts={[
            ["Armor Class", String(statistics.armorClass)],
            [
              "Hit points",
              `${state.currentHitPoints} / ${statistics.hitPointMaximum}${state.temporaryHitPoints > 0 ? ` (+${state.temporaryHitPoints} temporary)` : ""}`,
            ],
            ["Speed", `${statistics.speed} feet`],
            ["Initiative", signed(statistics.initiative)],
            ["Passive Perception", String(statistics.passivePerception)],
          ]}
        />
        {character.attacks.length > 0 ? (
          <ul className="mt-4 grid gap-1">
            {character.attacks.map((attack) => (
              <li key={attack.slug}>
                {attack.name}: {signed(attack.attackBonus)} to hit, {attack.damage}{" "}
                {attack.damageType}
              </li>
            ))}
          </ul>
        ) : null}
      </Section>
      <Section title="Abilities and saving throws">
        <Facts
          facts={ABILITIES.map((ability) => [
            ABILITY_LABELS[ability],
            `${statistics.abilityScores[ability]} (${signed(statistics.abilityModifiers[ability])}), save ${signed(statistics.savingThrows[ability].modifier)}`,
          ])}
        />
      </Section>
      <Section title="Skills">
        <Facts
          facts={SKILLS.map((skill) => [
            SKILL_LABELS[skill],
            signed(statistics.skills[skill].modifier),
          ])}
        />
      </Section>
      {spells.length > 0 ? (
        <Section title="Spells">
          <ul className="grid gap-1 sm:grid-cols-2">
            {spells.map((spell) => (
              <li key={spell.slug}>
                {spell.name}{" "}
                <span className="text-parchment-400">
                  ({spell.level === 0 ? "cantrip" : `level ${spell.level}`})
                </span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
      <Section title="Features">
        <ul className="grid gap-1 sm:grid-cols-2">
          {character.features.map((feature) => (
            <li key={`${feature.slug}-${feature.level}`}>{feature.name}</li>
          ))}
        </ul>
      </Section>
      <Section title="Equipment">
        {state.inventory.length === 0 ? (
          <p>Nothing carried.</p>
        ) : (
          <ul className="grid gap-1 sm:grid-cols-2">
            {state.inventory.map((item, index) => (
              <li key={`${item.slug}-${index}`}>
                {item.quantity} × {item.name}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }): React.JSX.Element {
  return (
    <Card>
      <SectionTitle>{title}</SectionTitle>
      <div className="mt-3 text-parchment-200">{children}</div>
    </Card>
  );
}

function Facts({ facts }: { facts: [string, string][] }): React.JSX.Element {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm text-parchment-400">{label}</dt>
          <dd className="font-semibold text-parchment-50">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
