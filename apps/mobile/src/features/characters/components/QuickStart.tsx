import {
  applyPreset,
  CHARACTER_PRESETS,
  type CharacterPreset,
  classGuide,
  DIFFICULTY_NAMES,
} from "@epiquest/character-guide";
import { useState } from "react";
import { Body, Button, Card, Disclosure, SectionTitle } from "../../../shared/components";
import type { DraftEditor } from "../use-draft";
import { draftApi } from "./StepGuide";

/** Ready-made characters: one press fills every step, then the summary shows the result. */
export function QuickStart({
  editor: { draft, replaceWith },
}: {
  editor: DraftEditor;
}): React.JSX.Element {
  const [applying, setApplying] = useState<string | null>(null);

  function choose(preset: CharacterPreset) {
    setApplying(preset.id);
    void replaceWith(() => applyPreset(draftApi, draft.id, preset)).finally(() =>
      setApplying(null),
    );
  }

  return (
    <Card>
      <SectionTitle>First character?</SectionTitle>
      <Body>
        Start from a ready-made one: every step is filled in with choices that work well together,
        and you change what you like. Or build your own below.
      </Body>
      <Disclosure label="Ready-made characters">
        {CHARACTER_PRESETS.map((preset) => {
          const guide = classGuide(preset.class);
          return (
            <Card key={preset.id}>
              <Body tone="strong">{preset.title}</Body>
              <Body tone="muted">
                {[preset.origin, guide && DIFFICULTY_NAMES[guide.difficulty]]
                  .filter(Boolean)
                  .join(" · ")}
              </Body>
              <Body>{preset.pitch}</Body>
              <Button
                label={applying === preset.id ? "Filling in…" : "Use this character"}
                accessibilityLabel={`Use the ${preset.title.toLowerCase()}`}
                variant="secondary"
                busy={applying === preset.id}
                disabled={applying !== null}
                onPress={() => choose(preset)}
              />
            </Card>
          );
        })}
      </Disclosure>
    </Card>
  );
}
