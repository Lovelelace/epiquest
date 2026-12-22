import { adviceFor, applyBuild, STEP_GUIDES } from "@epiquest/character-guide";
import type { WizardStep } from "@epiquest/schemas";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Body, Button, Card, Disclosure, SectionTitle } from "../../../shared/components";
import { getCreationOptions, updateDraft } from "../api";
import type { DraftEditor } from "../use-draft";

/** The API calls the shared builds need. */
export const draftApi = { getCreationOptions, updateDraft };

/** Why the step matters; the strongest choice and the tips are folded. */
export function StepGuide({
  step,
  editor: { draft, options, saveAll, replaceWith },
}: {
  step: WizardStep;
  editor: DraftEditor;
}): React.JSX.Element {
  const [isApplying, setIsApplying] = useState(false);
  const guide = STEP_GUIDES[step];
  const advice = useMemo(() => adviceFor(step, draft, options), [step, draft, options]);

  function apply(run: () => Promise<void>) {
    setIsApplying(true);
    void run().finally(() => setIsApplying(false));
  }

  return (
    <Card>
      <SectionTitle>Why this step matters</SectionTitle>
      <Body>{guide.why}</Body>
      <Disclosure label="Tips for new players">
        <Bullets items={guide.tips} />
      </Disclosure>
      {advice ? (
        <Disclosure label="Strongest choice">
          <Body>{advice.headline}</Body>
          <Bullets items={advice.reasons.map(({ pick, reason }) => `${pick}: ${reason}`)} />
          {advice.action ? (
            <Button
              label={advice.action.label}
              variant="secondary"
              busy={isApplying}
              onPress={() => apply(() => saveAll(advice.action?.updates ?? []))}
            />
          ) : null}
          {advice.build ? (
            <Button
              label={advice.build.label}
              variant="secondary"
              busy={isApplying}
              onPress={() =>
                apply(() =>
                  replaceWith(() =>
                    applyBuild(draftApi, draft.id, {
                      species: advice.build?.species ?? "",
                      class: draft.choices.class ?? "",
                      background: draft.choices.background ?? "acolyte",
                    }),
                  ),
                )
              }
            />
          ) : null}
          <Body tone="muted">
            Community consensus for levels 1 to 5: every class and species is playable, pick what
            you enjoy.
          </Body>
        </Disclosure>
      ) : null}
    </Card>
  );
}

function Bullets({ items }: { items: readonly string[] }): React.JSX.Element {
  return (
    <View style={styles.list}>
      {items.map((item) => (
        <View key={item} accessible accessibilityLabel={item} style={styles.item}>
          <Body>•</Body>
          <Body style={styles.text}>{item}</Body>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 6 },
  item: { flexDirection: "row", gap: 8 },
  text: { flex: 1 },
});
