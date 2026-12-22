import {
  ABILITY_NAMES,
  availableValues,
  EMPTY_SCORES,
  formatModifier,
  isComplete,
  isValidAssignment,
  METHOD_NAMES,
  originBonus,
  type PartialScores,
  POINT_BUY_MAX,
  POINT_BUY_MIN,
  POINT_BUY_START,
  pointsLeft,
  remainingValues,
} from "@epiquest/character-guide";
import { ABILITIES, type Ability, POINT_BUY_BUDGET } from "@epiquest/rules";
import type { AbilityMethod, CharacterDraft } from "@epiquest/schemas";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Body, Button, Card, RadioList, Stepper } from "../../../shared/components";
import { colors, fonts, TOUCH_TARGET } from "../../../shared/theme";
import type { DraftEditor } from "../use-draft";

const METHODS: { value: AbilityMethod; label: string; description: string }[] = [
  {
    value: "point-buy",
    label: METHOD_NAMES["point-buy"],
    description: `Spend ${POINT_BUY_BUDGET} points as you like: the most control.`,
  },
  {
    value: "standard-array",
    label: METHOD_NAMES["standard-array"],
    description: "Place six values given in advance: the quickest.",
  },
  {
    value: "rolled",
    label: METHOD_NAMES.rolled,
    description: "The server rolls the dice, once per character: chance decides.",
  },
];

function initialScores({ choices }: CharacterDraft): PartialScores {
  return (
    choices.baseAbilityScores ??
    (choices.abilityMethod === "point-buy" ? POINT_BUY_START : EMPTY_SCORES)
  );
}

/** Ability scores: point buy, standard array or 4d6 rolled by the server. */
export function AbilitiesStep({ editor }: { editor: DraftEditor }): React.JSX.Element {
  const { draft, options, update, rollScores } = editor;
  const method = draft.choices.abilityMethod;
  const [scores, setScores] = useState<PartialScores>(() => initialScores(draft));
  const [isRolling, setIsRolling] = useState(false);

  function setScore(ability: Ability, value: number | null) {
    const next = { ...scores, [ability]: value };
    setScores(next);
    if (method && isComplete(next) && isValidAssignment(method, draft, next)) {
      update({ baseAbilityScores: next });
    } else if (draft.choices.baseAbilityScores !== null) {
      // An invalid assignment is not saved: the next step stays closed.
      update({ baseAbilityScores: null });
    }
  }

  const values = method ? availableValues(method, draft) : [];
  const remaining = remainingValues(values, scores);
  const isReady = method !== null && (method === "point-buy" || values.length > 0);

  return (
    <>
      <RadioList
        legend="Method"
        options={METHODS}
        value={method}
        onChange={(value) => {
          const next = METHODS.find((item) => item.value === value)?.value;
          if (!next || next === method) return;
          setScores(next === "point-buy" ? POINT_BUY_START : EMPTY_SCORES);
          update({ abilityMethod: next, baseAbilityScores: null });
        }}
      />

      {method === "rolled" && !draft.abilityRolls ? (
        <Button
          label={isRolling ? "Rolling…" : "Roll the six scores"}
          busy={isRolling}
          onPress={() => {
            setIsRolling(true);
            void rollScores().finally(() => setIsRolling(false));
          }}
        />
      ) : null}

      {isReady ? (
        <Card>
          <Body tone="strong" accessibilityLiveRegion="polite">
            {method === "point-buy" ? pointsText(scores) : remainingText(remaining)}
          </Body>
          {method === "point-buy" ? null : (
            <Body tone="muted">Press a value to place it, press it again to take it back.</Body>
          )}
          {ABILITIES.map((ability) => {
            const base = scores[ability];
            const bonus = originBonus(options, ability);
            return (
              <View key={ability} style={styles.ability}>
                {method === "point-buy" ? (
                  <Stepper
                    label={ABILITY_NAMES[ability]}
                    value={base ?? POINT_BUY_MIN}
                    min={POINT_BUY_MIN}
                    max={POINT_BUY_MAX}
                    onChange={(value) => setScore(ability, value)}
                  />
                ) : (
                  <ValuePicker
                    label={ABILITY_NAMES[ability]}
                    value={base}
                    remaining={remaining}
                    onChange={(value) => setScore(ability, value)}
                  />
                )}
                <Body tone="muted">{finalText(base, bonus)}</Body>
              </View>
            );
          })}
        </Card>
      ) : null}
    </>
  );
}

function pointsText(scores: PartialScores): string {
  const left = pointsLeft(scores) ?? 0;
  return left >= 0
    ? `Points left: ${left} of ${POINT_BUY_BUDGET}.`
    : `Too many points spent: take back ${-left}.`;
}

function remainingText(remaining: number[]): string {
  return remaining.length > 0
    ? `Values to place: ${remaining.join(", ")}.`
    : "All values are placed.";
}

function finalText(base: number | null, bonus: number): string {
  if (base === null) return bonus > 0 ? `Species bonus: +${bonus}` : "Choose a value.";
  const final = base + bonus;
  const detail = bonus > 0 ? ` (${base} + ${bonus} from the species)` : "";
  return `Final score ${final}${detail}, modifier ${formatModifier(final)}`;
}

/** The values still free, and the one this ability has. Pressing it again takes it back. */
function ValuePicker({
  label,
  value,
  remaining,
  onChange,
}: {
  label: string;
  value: number | null;
  remaining: number[];
  onChange: (value: number | null) => void;
}): React.JSX.Element {
  const offered = [...new Set(value === null ? remaining : [value, ...remaining])].sort(
    (a, b) => b - a,
  );
  return (
    <View style={styles.picker}>
      <Body tone="strong">{label}</Body>
      <View style={styles.values}>
        {offered.map((item) => {
          const isChosen = item === value;
          return (
            <Pressable
              key={item}
              accessibilityRole="checkbox"
              accessibilityLabel={`${label}: ${item}`}
              accessibilityState={{ checked: isChosen }}
              onPress={() => onChange(isChosen ? null : item)}
              style={[styles.value, isChosen && styles.chosen]}
            >
              <Text style={[styles.valueText, isChosen && styles.chosenText]}>{item}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ability: { gap: 4, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors["tavern-600"] },
  picker: { gap: 8 },
  values: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  value: {
    minWidth: TOUCH_TARGET,
    minHeight: TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors["tavern-600"],
    backgroundColor: colors["tavern-800"],
  },
  chosen: { borderColor: colors["gold-400"], backgroundColor: colors["gold-400"] },
  valueText: { fontFamily: fonts.bodyStrong, fontSize: 18, color: colors["parchment-100"] },
  chosenText: { color: colors.ink },
});
