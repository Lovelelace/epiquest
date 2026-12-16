import { MAX_PARTY_LEVEL, MIN_PARTY_LEVEL } from "@epiquest/rules";
import { z } from "zod";

/** Where prepared encounters are kept, in this browser. */
export const ENCOUNTERS_STORAGE_KEY = "epiquest.encounters.v1";

export const MAX_PARTY_SIZE = 10;
/** The table places at most 20 tokens at once. */
export const MAX_ENCOUNTER_CREATURES = 20;

const encounterMonsterSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
  challengeRating: z.number().min(0),
  xp: z.int().min(0),
  count: z.int().min(1).max(MAX_ENCOUNTER_CREATURES),
});

const encounterSchema = z.object({
  id: z.string().min(1),
  name: z.string().max(120),
  party: z.object({
    size: z.int().min(1).max(MAX_PARTY_SIZE),
    level: z.int().min(MIN_PARTY_LEVEL).max(MAX_PARTY_LEVEL),
  }),
  monsters: z.array(encounterMonsterSchema),
});

export type EncounterMonster = z.infer<typeof encounterMonsterSchema>;
export type Encounter = z.infer<typeof encounterSchema>;

/** Reads the saved encounters; anything unreadable is dropped rather than breaking the page. */
export function loadEncounters(raw: string | null): Encounter[] {
  if (raw === null) return [];
  try {
    const parsed = z.array(z.unknown()).safeParse(JSON.parse(raw));
    if (!parsed.success) return [];
    return parsed.data.flatMap((item) => {
      const encounter = encounterSchema.safeParse(item);
      return encounter.success ? [encounter.data] : [];
    });
  } catch {
    return [];
  }
}

export function newEncounter(id: string, number: number): Encounter {
  return { id, name: `Encounter ${number}`, party: { size: 4, level: 1 }, monsters: [] };
}

/** Number of creatures in the encounter. */
export function creatureCount(encounter: Encounter): number {
  return encounter.monsters.reduce((total, monster) => total + monster.count, 0);
}

export function totalXp(encounter: Encounter): number {
  return encounter.monsters.reduce((total, monster) => total + monster.xp * monster.count, 0);
}

/** Adds one creature of a monster: a new line, or one more on its line. */
export function addMonster(
  encounter: Encounter,
  monster: Omit<EncounterMonster, "count">,
): Encounter {
  if (creatureCount(encounter) >= MAX_ENCOUNTER_CREATURES) return encounter;
  const existing = encounter.monsters.find((line) => line.slug === monster.slug);
  if (existing !== undefined) return setCount(encounter, monster.slug, existing.count + 1);
  return { ...encounter, monsters: [...encounter.monsters, { ...monster, count: 1 }] };
}

/** Changes how many creatures of a monster; 0 removes the line. Keeps the 20-creature limit. */
export function setCount(encounter: Encounter, slug: string, count: number): Encounter {
  const others = encounter.monsters
    .filter((line) => line.slug !== slug)
    .reduce((total, line) => total + line.count, 0);
  const allowed = Math.max(0, Math.min(Math.trunc(count), MAX_ENCOUNTER_CREATURES - others));
  return {
    ...encounter,
    monsters: encounter.monsters.flatMap((line) =>
      line.slug !== slug ? [line] : allowed === 0 ? [] : [{ ...line, count: allowed }],
    ),
  };
}
