/** Defensive reading of raw SRD data to display an option's details. */

type Raw = Record<string, unknown>;

function isRecord(value: unknown): value is Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function records(value: unknown): Raw[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function names(value: unknown): string[] {
  return records(value)
    .map((entry) => entry.name)
    .filter((name): name is string => typeof name === "string");
}

export interface DetailFact {
  label: string;
  value: string;
}

const ABILITY_LABELS: Record<string, string> = {
  str: "Str",
  dex: "Dex",
  con: "Con",
  int: "Int",
  wis: "Wis",
  cha: "Cha",
};

function abilityBonuses(data: Raw): string {
  return records(data.ability_bonuses)
    .map((bonus) => {
      const ability = isRecord(bonus.ability_score) ? String(bonus.ability_score.index) : "";
      return `${ABILITY_LABELS[ability] ?? ability} +${String(bonus.bonus)}`;
    })
    .join(", ");
}

/** Key facts about a species, class or background. */
export function detailFacts(entity: string, data: Raw): DetailFact[] {
  const facts: DetailFact[] = [];
  const add = (label: string, value: string) => {
    if (value) facts.push({ label, value });
  };
  if (entity === "species") {
    add("Ability score increase", abilityBonuses(data));
    if (typeof data.speed === "number") add("Speed", `${data.speed} feet`);
    add("Traits", [...names(data.traits), ...names(data.racial_traits)].join(", "));
    add("Languages", names(data.languages).join(", "));
  } else if (entity === "classes") {
    if (typeof data.hit_die === "number") add("Hit die", `d${data.hit_die}`);
    add("Saving throws", names(data.saving_throws).join(", "));
    add("Proficiencies", names(data.proficiencies).join(", "));
    const [choice] = records(data.proficiency_choices);
    if (choice && typeof choice.desc === "string") add("Skills", choice.desc);
  } else {
    add("Proficiencies", names(data.starting_proficiencies).join(", "));
  }
  return facts;
}

/** Subspecies offered by a species ("high-elf" for "elf"). */
export function subspecies(data: Raw): { slug: string; name: string }[] {
  return records(data.subraces).flatMap((entry) =>
    typeof entry.index === "string" && typeof entry.name === "string"
      ? [{ slug: entry.index, name: entry.name }]
      : [],
  );
}
