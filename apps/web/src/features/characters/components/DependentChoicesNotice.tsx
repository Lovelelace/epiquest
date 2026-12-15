import type { CharacterDraft, DraftChoices } from "@epiquest/schemas";

type OriginChoice = "species" | "class" | "background";

/** Choices the server clears when an origin choice changes (see `mergeChoices` on the server). */
const CLEARED_BY: Record<OriginChoice, { keys: (keyof DraftChoices)[]; names: string }> = {
  species: { keys: ["chosenSkills", "expertise"], names: "your class skills" },
  background: { keys: ["chosenSkills", "expertise"], names: "your class skills" },
  class: {
    keys: ["chosenSkills", "expertise", "subclass", "cantrips", "spells", "equipment"],
    names: "your skills, subclass, spells and equipment",
  },
};

const CHOICE_NAMES: Record<OriginChoice, string> = {
  species: "species",
  class: "class",
  background: "background",
};

function hasValue(value: unknown): boolean {
  return Array.isArray(value) ? value.length > 0 : value !== null;
}

/** Choices that `changed` would clear and that the draft has already made. */
export function choicesClearedBy(changed: OriginChoice, draft: CharacterDraft): boolean {
  return CLEARED_BY[changed].keys.some((key) => hasValue(draft.choices[key]));
}

/** Names of the choices cleared between two versions of a draft, for the status message. */
export function clearedChoices(before: CharacterDraft, after: CharacterDraft): string | null {
  for (const changed of ["class", "species", "background"] as const) {
    if (before.choices[changed] === after.choices[changed]) continue;
    const { keys, names } = CLEARED_BY[changed];
    const lost = keys.some((key) => hasValue(before.choices[key]) && !hasValue(after.choices[key]));
    if (lost) {
      return `The ${CHOICE_NAMES[changed]} changed: ${names} were cleared. Choose them again in the next steps.`;
    }
  }
  return null;
}

interface DependentChoicesNoticeProps {
  changed: OriginChoice;
  draft: CharacterDraft;
}

/** Warns, before the change, that changing an origin choice clears the choices made after it. */
export function DependentChoicesNotice({ changed, draft }: DependentChoicesNoticeProps) {
  if (!choicesClearedBy(changed, draft)) return null;
  return (
    <p className="rounded border-l-4 border-amber-600 bg-amber-50 p-3 text-slate-900">
      <strong>Careful:</strong> changing the {CHOICE_NAMES[changed]} clears{" "}
      {CLEARED_BY[changed].names}, because they depend on it. You will choose them again.
    </p>
  );
}
