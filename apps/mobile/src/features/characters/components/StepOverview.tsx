import { CREATION_STEPS, firstIncompleteStep } from "@epiquest/character-guide";
import type { CharacterDraft, CreationOptions, WizardStep } from "@epiquest/schemas";
import { StyleSheet, View } from "react-native";
import { Body, Button, Disclosure } from "../../../shared/components";
import { colors } from "../../../shared/theme";

/** Where the player is, and the way back to any step already open. */
export function StepOverview({
  draft,
  options,
  current,
  onSelect,
}: {
  draft: CharacterDraft;
  options: CreationOptions | null;
  current: number;
  onSelect: (step: WizardStep) => void;
}): React.JSX.Element {
  const reachable = firstIncompleteStep(draft, options) ?? CREATION_STEPS.length - 1;
  return (
    <View style={styles.block}>
      <View accessibilityElementsHidden importantForAccessibility="no" style={styles.bar}>
        {CREATION_STEPS.map((step, index) => (
          <View key={step.id} style={[styles.part, index <= current && styles.done]} />
        ))}
      </View>
      <Disclosure label="All steps">
        {CREATION_STEPS.map((step, index) => {
          const state =
            index === current
              ? "current step"
              : index > reachable
                ? "not available yet"
                : step.missing(draft, options) === null
                  ? "done"
                  : "to complete";
          const label = `${index + 1}. ${step.label}`;
          return index === current || index > reachable ? (
            <Body key={step.id} tone={index === current ? "strong" : "muted"}>
              {`${label} (${state})`}
            </Body>
          ) : (
            <Button
              key={step.id}
              label={`${label} (${state})`}
              variant="quiet"
              onPress={() => onSelect(step.id)}
            />
          );
        })}
      </Disclosure>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 4 },
  bar: { flexDirection: "row", gap: 4 },
  part: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors["tavern-600"] },
  done: { backgroundColor: colors["gold-400"] },
});
