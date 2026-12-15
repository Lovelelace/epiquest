import { ABILITIES, ABILITY_LABELS } from "@epiquest/rules";
import type { SrdEntry } from "@/shared/lib/srd";
import { capitalize, formatChallenge, signedModifier } from "../monsters";

const SOURCE_KEYS = {
  str: "strength",
  dex: "dexterity",
  con: "constitution",
  int: "intelligence",
  wis: "wisdom",
  cha: "charisma",
} as const;

interface Feature {
  name: string;
  desc: string;
  usage?: { type?: string; times?: number; dice?: string; min_value?: number };
}

function features(value: unknown): Feature[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is Feature =>
      typeof item === "object" && item !== null && "name" in item && "desc" in item,
  );
}

function usage(feature: Feature): string {
  const use = feature.usage;
  if (!use?.type) return "";
  if (use.type === "per day") return ` (${use.times ?? 1}/day)`;
  if (use.type === "recharge on roll") return ` (recharge ${use.min_value ?? 6}–6)`;
  return ` (${use.type})`;
}

function listText(value: unknown): string | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  return value
    .map((item) =>
      typeof item === "string"
        ? item
        : typeof item === "object" && item !== null && "name" in item
          ? String(item.name)
          : "",
    )
    .filter(Boolean)
    .join(", ");
}

function entriesText(value: unknown, skip: string[] = []): string | null {
  if (typeof value !== "object" || value === null) return null;
  const parts = Object.entries(value)
    .filter(([key]) => !skip.includes(key))
    .map(([key, amount]) => `${key.replace(/_/g, " ")} ${String(amount)}`);
  return parts.length > 0 ? parts.join(", ") : null;
}

function proficiencies(value: unknown, prefix: string): string | null {
  if (!Array.isArray(value)) return null;
  const parts = value
    .map((item) => item as { value?: number; proficiency?: { name?: string } })
    .filter((item) => item.proficiency?.name?.startsWith(prefix))
    .map((item) => {
      const name = (item.proficiency?.name ?? "").slice(prefix.length);
      const bonus = item.value ?? 0;
      return `${name} ${bonus >= 0 ? "+" : "−"}${Math.abs(bonus)}`;
    });
  return parts.length > 0 ? parts.join(", ") : null;
}

function armorClass(value: unknown, fallback: number): string {
  if (!Array.isArray(value) || value.length === 0) return String(fallback);
  const first = value[0] as { value?: number; type?: string; armor?: { name?: string }[] };
  const armor = first.armor?.map((item) => item.name).join(", ");
  const detail = armor ?? (first.type && first.type !== "dex" ? `${first.type} armor` : null);
  return detail ? `${first.value ?? fallback} (${detail})` : String(first.value ?? fallback);
}

type HeadingLevel = 1 | 2 | 3 | 4 | 5;

function FeatureList({
  id,
  title,
  items,
  level,
}: {
  id: string;
  title: string;
  items: Feature[];
  level: HeadingLevel;
}) {
  if (items.length === 0) return null;
  const Heading = `h${level + 1}` as "h2";
  return (
    <section aria-labelledby={id} className="grid gap-2">
      <Heading id={id} className="border-b-2 border-red-900 text-xl font-semibold text-red-900">
        {title}
      </Heading>
      {items.map((item) => (
        <p key={item.name} lang="en">
          <strong className="italic">
            {item.name}
            {usage(item)}.
          </strong>{" "}
          {item.desc}
        </p>
      ))}
    </section>
  );
}

/**
 * A monster's stat block, laid out like the rules: identity, defenses, abilities, actions.
 * `headingLevel` is the level of the monster's name (1 on its own page), sections go one below.
 */
export function StatBlock({
  monster,
  headingLevel = 1,
}: {
  monster: SrdEntry<"monsters">;
  headingLevel?: HeadingLevel;
}) {
  const data = monster.data;
  const Title = `h${headingLevel}` as "h1";
  // Section ids must stay unique when several stat blocks are on the same page.
  const ids = (name: string) => `${monster.slug}-${name}`;
  const alignment = typeof data.alignment === "string" ? data.alignment : "";
  const subtype = typeof data.subtype === "string" ? ` (${data.subtype})` : "";
  const xp = typeof data.xp === "number" ? ` (${data.xp.toLocaleString("en")} XP)` : "";
  const facts: [string, string | null][] = [
    ["Armor Class", armorClass(data.armor_class, monster.armorClass)],
    [
      "Hit Points",
      `${monster.hitPoints}${typeof data.hit_dice === "string" ? ` (${String(data.hit_points_roll ?? data.hit_dice)})` : ""}`,
    ],
    ["Speed", entriesText(data.speed)],
  ];
  const details: [string, string | null][] = [
    ["Saving Throws", proficiencies(data.proficiencies, "Saving Throw: ")],
    ["Skills", proficiencies(data.proficiencies, "Skill: ")],
    ["Damage Vulnerabilities", listText(data.damage_vulnerabilities)],
    ["Damage Resistances", listText(data.damage_resistances)],
    ["Damage Immunities", listText(data.damage_immunities)],
    ["Condition Immunities", listText(data.condition_immunities)],
    ["Senses", entriesText(data.senses)],
    ["Languages", typeof data.languages === "string" && data.languages ? data.languages : "—"],
    ["Challenge", `${formatChallenge(monster.challengeRating)}${xp}`],
    [
      "Proficiency Bonus",
      typeof data.proficiency_bonus === "number" ? `+${data.proficiency_bonus}` : null,
    ],
  ];
  const shown = (rows: [string, string | null][]) =>
    rows.filter((row): row is [string, string] => row[1] !== null);

  return (
    <article className="grid gap-4 rounded border-2 border-red-900 bg-amber-50 p-5 text-slate-900">
      <header>
        <Title lang="en" className="text-3xl font-bold text-red-900">
          {monster.name}
        </Title>
        <p className="italic">
          {capitalize(monster.size)} {monster.type}
          {subtype}, {alignment}
        </p>
      </header>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {shown(facts).map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-semibold text-red-900">{label}</dt>
            <dd lang="en">{value}</dd>
          </div>
        ))}
      </dl>
      <table className="w-full max-w-xl border-collapse text-center">
        <caption className="sr-only">Ability scores and modifiers</caption>
        <thead>
          <tr>
            {ABILITIES.map((ability) => (
              <th key={ability} scope="col" className="font-semibold text-red-900">
                <abbr title={ABILITY_LABELS[ability]}>{ability.toUpperCase()}</abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {ABILITIES.map((ability) => {
              const score = Number(data[SOURCE_KEYS[ability]] ?? 10);
              return (
                <td key={ability}>
                  {score} ({signedModifier(score)})
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {shown(details).map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-semibold text-red-900">{label}</dt>
            <dd lang="en">{value}</dd>
          </div>
        ))}
      </dl>
      <FeatureList
        id={ids("traits")}
        title="Traits"
        items={features(data.special_abilities)}
        level={headingLevel}
      />
      <FeatureList
        id={ids("actions")}
        title="Actions"
        items={features(data.actions)}
        level={headingLevel}
      />
      <FeatureList
        id={ids("reactions")}
        title="Reactions"
        items={features(data.reactions)}
        level={headingLevel}
      />
      <FeatureList
        id={ids("legendary-actions")}
        title="Legendary Actions"
        items={features(data.legendary_actions)}
        level={headingLevel}
      />
    </article>
  );
}
