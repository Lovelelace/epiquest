import type { CharacterDraft, DraftChoices } from "@epiquest/schemas";

/** A choice that others depend on. */
export type OriginChoice = "species" | "class" | "background";

/** Choices the server clears when an origin choice changes (see `mergeChoices` on the server). */
const CLEARED_BY: Record<OriginChoice, { keys: (keyof DraftChoices)[]; names: string }> = {
  species: { keys: ["chosenSkills", "expertise"], names: "your class skills" },
  background: { keys: ["chosenSkills", "expertise"], names: "your class skills" },
  class: {
    keys: ["chosenSkills", "expertise", "subclass", "cantrips", "spells", "equipment"],
    names: "your skills, subclass, spells and equipment",
  },
};

function hasValue(value: unknown): boolean {
  return Array.isArray(value) ? value.length > 0 : value !== null;
}

/** Names of the choices already made that changing `changed` would clear, or null if none. */
export function choicesClearedBy(changed: OriginChoice, draft: CharacterDraft): string | null {
  const { keys, names } = CLEARED_BY[changed];
  return keys.some((key) => hasValue(draft.choices[key])) ? names : null;
}

/** Names of the choices cleared between two versions of a draft, for the status message. */
export function clearedChoices(before: CharacterDraft, after: CharacterDraft): string | null {
  for (const changed of ["class", "species", "background"] as const) {
    if (before.choices[changed] === after.choices[changed]) continue;
    const { keys, names } = CLEARED_BY[changed];
    const lost = keys.some((key) => hasValue(before.choices[key]) && !hasValue(after.choices[key]));
    if (lost) {
      return `The ${changed} changed: ${names} were cleared. Choose them again in the next steps.`;
    }
  }
  return null;
}
