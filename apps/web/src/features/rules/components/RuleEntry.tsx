"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getSrdEntry, names, paragraphs, type SrdEntry, text } from "@/shared/lib/srd";
import { humanize, RULE_TYPE_NAMES, type RuleType, spellLevel } from "../search-params";

export type RuleEntryData = SrdEntry<"spells" | "items" | "conditions">;
type Entry = RuleEntryData;

function Facts({ facts }: { facts: [string, string | null][] }) {
  const shown = facts.filter((fact): fact is [string, string] => fact[1] !== null);
  if (shown.length === 0) return null;
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
      {shown.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="font-semibold">{label}</dt>
          <dd lang="en">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
}

function spellFacts(entry: Entry): [string, string | null][] {
  const data = entry.data;
  const components = Array.isArray(data.components) ? data.components.join(", ") : null;
  const material = text(data, "material");
  const classes = names(data.classes);
  return [
    ["Casting time", text(data, "casting_time")],
    ["Range", text(data, "range")],
    ["Components", components && (material ? `${components} (${material})` : components)],
    ["Duration", text(data, "duration")],
    ["Concentration", data.concentration === true ? "Yes" : null],
    ["Ritual", data.ritual === true ? "Yes" : null],
    ["Classes", classes.length > 0 ? classes.join(", ") : null],
  ];
}

function itemFacts(entry: Entry): [string, string | null][] {
  const data = entry.data;
  const cost = record(data.cost);
  const damage = record(data.damage);
  const twoHanded = record(data.two_handed_damage);
  const armor = record(data.armor_class);
  const damageType = record(damage?.damage_type);
  const properties = names(data.properties);
  const armorText = armor
    ? `${String(armor.base)}${armor.dex_bonus === true ? ` + Dexterity${typeof armor.max_bonus === "number" ? ` (max ${armor.max_bonus})` : ""}` : ""}`
    : null;
  return [
    ["Category", text(data, "category_range") ?? text(data, "armor_category")],
    ["Rarity", "rarity" in entry && entry.rarity ? humanize(entry.rarity) : null],
    ["Cost", cost ? `${String(cost.quantity)} ${String(cost.unit)}` : null],
    ["Weight", typeof data.weight === "number" ? `${data.weight} lb` : null],
    [
      "Damage",
      damage
        ? `${String(damage.damage_dice)} ${String(damageType?.name ?? "").toLowerCase()}${
            twoHanded ? ` (${String(twoHanded.damage_dice)} two-handed)` : ""
          }`
        : null,
    ],
    ["Armor Class", armorText],
    [
      "Strength required",
      typeof data.str_minimum === "number" && data.str_minimum > 0
        ? String(data.str_minimum)
        : null,
    ],
    ["Stealth", data.stealth_disadvantage === true ? "Disadvantage" : null],
    ["Properties", properties.length > 0 ? properties.join(", ") : null],
  ];
}

function subtitle(type: RuleType, entry: Entry): string {
  if (type === "spells" && "level" in entry) {
    return `${spellLevel(entry.level)} · ${humanize(entry.school)}`;
  }
  if (type === "items" && "category" in entry) return humanize(entry.category);
  return "Condition";
}

/** One SRD entry: its key facts, then its rules text. */
export function RuleEntry({ type, slug }: { type: RuleType; slug: string }) {
  const [entry, setEntry] = useState<Entry | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getSrdEntry(type, slug)
      .then(setEntry)
      .catch(() => setError(`This ${RULE_TYPE_NAMES[type].singular} could not be found.`));
  }, [type, slug]);

  const back = (
    <Link href={`/rules?type=${type}`} className="text-blue-800 underline">
      Back to the {RULE_TYPE_NAMES[type].plural.toLowerCase()}
    </Link>
  );
  if (error) {
    return (
      <div className="grid gap-4">
        <h1 className="text-3xl font-bold">Not found</h1>
        <p role="alert">{error}</p>
        <p>{back}</p>
      </div>
    );
  }
  if (!entry) return <p>Loading…</p>;

  return (
    <div className="grid gap-6">
      <p>{back}</p>
      <RuleDetails type={type} entry={entry} headingLevel={1} />
    </div>
  );
}

type HeadingLevel = 1 | 2 | 3;

/**
 * An SRD entry's title, key facts and rules text. Used by the rules page and by the game table's
 * "Rules" tab, where it sits under other headings (`headingLevel`).
 */
export function RuleDetails({
  type,
  entry,
  headingLevel = 1,
}: {
  type: RuleType;
  entry: Entry;
  headingLevel?: HeadingLevel;
}) {
  const Title = `h${headingLevel}` as "h1";
  const Section = `h${headingLevel + 1}` as "h2";
  const higherId = `${entry.slug}-higher-levels`;
  const body = paragraphs(entry.data.desc);
  const higher = paragraphs(entry.data.higher_level);
  const description = body.length > 0 ? body : paragraphs(entry.description);
  const facts = type === "spells" ? spellFacts(entry) : type === "items" ? itemFacts(entry) : [];
  return (
    <article className="grid gap-6">
      <header>
        <Title
          lang="en"
          tabIndex={-1}
          className={headingLevel === 1 ? "text-3xl font-bold" : "text-xl font-bold"}
        >
          {entry.name}
        </Title>
        <p className="text-slate-700">{subtitle(type, entry)}</p>
      </header>
      <Facts facts={facts} />
      {description.length > 0 && (
        <div lang="en" className="grid gap-3">
          {description.map((paragraph, index) => (
            <p key={index} className="whitespace-pre-line">
              {paragraph}
            </p>
          ))}
        </div>
      )}
      {higher.length > 0 && (
        <section aria-labelledby={higherId}>
          <Section id={higherId} className="text-lg font-semibold">
            At higher levels
          </Section>
          {higher.map((paragraph, index) => (
            <p key={index} lang="en">
              {paragraph}
            </p>
          ))}
        </section>
      )}
    </article>
  );
}
