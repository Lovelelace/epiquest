import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Pressable, StyleSheet, View } from "react-native";
import { colors, TOUCH_TARGET } from "../theme";
import { Body, SectionTitle } from "./Text";

export interface Choice {
  value: string;
  label: string;
  /** A sentence that helps to choose, read after the name. */
  description?: string | undefined;
}

/** One choice among several. */
export function RadioList({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: readonly Choice[];
  value: string | null;
  onChange: (value: string) => void;
}): React.JSX.Element {
  return (
    <View style={styles.group}>
      <SectionTitle>{legend}</SectionTitle>
      <View accessibilityRole="radiogroup" style={styles.list}>
        {options.map((option) => (
          <ChoiceRow
            key={option.value}
            role="radio"
            option={option}
            isChecked={option.value === value}
            onPress={() => onChange(option.value)}
          />
        ))}
      </View>
    </View>
  );
}

/** Several choices, up to `max`: the others are then disabled until one is taken back. */
export function CheckList({
  legend,
  hint,
  options,
  selected,
  max,
  onChange,
}: {
  legend: string;
  hint: string;
  options: readonly Choice[];
  selected: readonly string[];
  max: number;
  onChange: (selected: string[]) => void;
}): React.JSX.Element {
  const isFull = selected.length >= max;
  return (
    <View style={styles.group}>
      <SectionTitle>{legend}</SectionTitle>
      <Body tone="muted" accessibilityLiveRegion="polite">
        {`${hint} (${selected.length} of ${max})`}
      </Body>
      <View style={styles.list}>
        {options.map((option) => {
          const isChecked = selected.includes(option.value);
          return (
            <ChoiceRow
              key={option.value}
              role="checkbox"
              option={option}
              isChecked={isChecked}
              isDisabled={!isChecked && isFull}
              onPress={() =>
                onChange(
                  isChecked
                    ? selected.filter((value) => value !== option.value)
                    : [...selected, option.value],
                )
              }
            />
          );
        })}
      </View>
    </View>
  );
}

/** A setting that is on or off. */
export function Checkbox({
  label,
  description,
  isChecked,
  onChange,
}: {
  label: string;
  description?: string;
  isChecked: boolean;
  onChange: (isChecked: boolean) => void;
}): React.JSX.Element {
  return (
    <ChoiceRow
      role="checkbox"
      option={{ value: label, label, description }}
      isChecked={isChecked}
      onPress={() => onChange(!isChecked)}
    />
  );
}

const ICONS = {
  radio: { on: "radiobox-marked", off: "radiobox-blank" },
  checkbox: { on: "checkbox-marked", off: "checkbox-blank-outline" },
} as const;

function ChoiceRow({
  role,
  option,
  isChecked,
  isDisabled = false,
  onPress,
}: {
  role: "radio" | "checkbox";
  option: Choice;
  isChecked: boolean;
  isDisabled?: boolean;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={option.label}
      {...(option.description ? { accessibilityHint: option.description } : {})}
      accessibilityState={{ checked: isChecked, disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        isChecked && styles.checked,
        pressed && styles.pressed,
        isDisabled && styles.disabled,
      ]}
    >
      <MaterialCommunityIcons
        name={ICONS[role][isChecked ? "on" : "off"]}
        size={22}
        color={isChecked ? colors["gold-400"] : colors["parchment-400"]}
      />
      <View style={styles.text}>
        <Body tone="strong">{option.label}</Body>
        {option.description ? <Body tone="muted">{option.description}</Body> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  list: { gap: 8 },
  row: {
    minHeight: TOUCH_TARGET,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors["tavern-600"],
    backgroundColor: colors["tavern-800"],
  },
  checked: { borderColor: colors["gold-400"], backgroundColor: colors["tavern-750"] },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
  text: { flex: 1 },
});
