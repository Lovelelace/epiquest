"use client";

import type { CharacterDraft, DraftChoices } from "@epiquest/schemas";
import { useCreationOptions } from "../use-creation-options";
import { CheckboxGroup } from "./CheckboxGroup";
import { spellsToChoose } from "@epiquest/character-guide";

interface SpellsStepProps {
  draft: CharacterDraft;
  update: (choices: Partial<DraftChoices>) => void;
}

/** Spells step: cantrips and spells from the class list, at the available level. */
export function SpellsStep({ draft, update }: SpellsStepProps) {
  const { options, error } = useCreationOptions(draft.id, "spells");
  if (error) return <p role="alert">{error}</p>;
  if (!options) return <p>Loading spells…</p>;
  const spellcasting = options.spellcasting;
  if (!spellcasting || (spellcasting.cantripsKnown === 0 && spellcasting.maxSpells === 0)) {
    return <p>Your class does not cast spells at level 1: move on to the next step.</p>;
  }
  const toOption = (spell: { slug: string; name: string }) => ({
    value: spell.slug,
    label: spell.name,
    lang: "en",
  });
  return (
    <div className="grid gap-6">
      {spellcasting.cantripsKnown > 0 && (
        <CheckboxGroup
          legend="Cantrips"
          hint={`Choose ${spellcasting.cantripsKnown} cantrips`}
          options={spellcasting.spellList.filter((spell) => spell.level === 0).map(toOption)}
          selected={draft.choices.cantrips}
          max={spellcasting.cantripsKnown}
          onChange={(cantrips) => update({ cantrips })}
        />
      )}
      {spellcasting.maxSpells > 0 && (
        <CheckboxGroup
          legend="1st-level spells"
          hint={`Choose ${spellsToChoose(options)} spells`}
          options={spellcasting.spellList.filter((spell) => spell.level > 0).map(toOption)}
          selected={draft.choices.spells}
          max={spellsToChoose(options)}
          onChange={(spells) => update({ spells })}
        />
      )}
    </div>
  );
}
