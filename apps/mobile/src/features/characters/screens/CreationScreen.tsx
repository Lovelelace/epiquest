import { CREATION_STEPS, firstIncompleteStep } from "@epiquest/character-guide";
import type { WizardStep } from "@epiquest/schemas";
import { useLocalSearchParams } from "expo-router";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, type ScrollView, StyleSheet, View } from "react-native";
import { Alert, Body, Button, LoadError, Screen, Title } from "../../../shared/components";
import { QuickStart } from "../components/QuickStart";
import { STEP_FORMS } from "../components/step-forms";
import { StepGuide } from "../components/StepGuide";
import { StepOverview } from "../components/StepOverview";
import { type DraftEditor, useDraft } from "../use-draft";

/** Step-by-step creation of a character. Each choice is saved in the server's draft. */
export default function CreationScreen(): React.JSX.Element {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { editor, loadError, retry } = useDraft(id);
  if (editor) return <Wizard editor={editor} />;
  return (
    <Screen hasHeader>
      {loadError ? (
        <LoadError message={loadError} onRetry={retry} />
      ) : (
        <Alert title="Loading the draft…" />
      )}
    </Screen>
  );
}

function Wizard({ editor }: { editor: DraftEditor }): React.JSX.Element {
  const { draft, options, saveAll, notice, error } = editor;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [isMoving, setIsMoving] = useState(false);
  const [formReason, setFormReason] = useState<string | null>(null);
  const index = Math.max(
    0,
    CREATION_STEPS.findIndex((step) => step.id === draft.step),
  );
  const step = CREATION_STEPS[index]!;
  const heading = `Step ${index + 1} of ${CREATION_STEPS.length}: ${step.label}`;

  const shown = useRef(index);
  useEffect(() => {
    if (shown.current === index) return;
    shown.current = index;
    scroll.current?.scrollTo({ y: 0, animated: false });
    AccessibilityInfo.announceForAccessibility(heading);
  }, [index, heading]);

  function goTo(target: WizardStep) {
    setIsMoving(true);
    void saveAll([{ step: target }]).finally(() => setIsMoving(false));
  }

  const previous = CREATION_STEPS[index - 1];
  const next = CREATION_STEPS[index + 1];
  const missing = step.missing(draft, options);
  const firstIncomplete = firstIncompleteStep(draft, options);
  // An earlier step can become incomplete again, for example after a change of class.
  const earlier =
    firstIncomplete !== null && firstIncomplete < index ? CREATION_STEPS[firstIncomplete] : null;
  const blocked = earlier ? `Complete the ${earlier.label} step first.` : (missing ?? formReason);

  return (
    <Screen
      hasHeader
      scrollRef={scroll}
      footer={
        <View style={styles.footer}>
          {next && blocked ? (
            <Body tone="muted" accessibilityLiveRegion="polite">
              {blocked}
            </Body>
          ) : null}
          <View style={styles.buttons}>
            {previous ? (
              <View style={styles.button}>
                <Button
                  label="Back"
                  accessibilityLabel={`Back: ${previous.label}`}
                  variant="quiet"
                  disabled={isMoving}
                  onPress={() => goTo(previous.id)}
                />
              </View>
            ) : null}
            {next ? (
              <View style={styles.next}>
                <Button
                  label={`Next: ${next.label}`}
                  disabled={blocked !== null}
                  busy={isMoving}
                  onPress={() => goTo(next.id)}
                />
              </View>
            ) : null}
          </View>
        </View>
      }
    >
      <StepOverview draft={draft} options={options} current={index} onSelect={goTo} />
      <Title>{heading}</Title>
      {error ? <Alert tone="error" title={error} /> : null}
      {notice ? <Alert title={notice} /> : null}
      {earlier ? (
        <Alert title={`${earlier.label} needs your attention`}>
          {earlier.missing(draft, options)}
        </Alert>
      ) : null}
      {step.id === "species" && !draft.choices.species && !draft.choices.class ? (
        <QuickStart editor={editor} />
      ) : null}
      <StepGuide key={`guide-${step.id}`} step={step.id} editor={editor} />
      {STEP_FORMS[step.id](editor, setFormReason, goTo)}
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { gap: 8 },
  buttons: { flexDirection: "row", gap: 12 },
  button: { flex: 1 },
  next: { flex: 2 },
});
