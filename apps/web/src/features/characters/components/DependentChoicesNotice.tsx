import { choicesClearedBy, type OriginChoice } from "@epiquest/character-guide";
import type { CharacterDraft } from "@epiquest/schemas";

interface DependentChoicesNoticeProps {
  changed: OriginChoice;
  draft: CharacterDraft;
}

/** Warns, before the change, that changing an origin choice clears the choices made after it. */
export function DependentChoicesNotice({ changed, draft }: DependentChoicesNoticeProps) {
  const cleared = choicesClearedBy(changed, draft);
  if (!cleared) return null;
  return (
    <p className="rounded border-l-4 border-amber-600 bg-amber-50 p-3 text-slate-900">
      <strong>Careful:</strong> changing the {changed} clears {cleared}, because they depend on it.
      You will choose them again.
    </p>
  );
}
