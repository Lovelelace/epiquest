import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, TOUCH_TARGET } from "../theme";
import { Body } from "./Text";

export interface Segment<T extends string> {
  value: T;
  label: string;
  /** Read instead of a short label: "gold pieces" for "gp". */
  accessibilityLabel?: string;
  isDisabled?: boolean;
}

/** One choice among a few short ones, side by side. Longer ones go to a `RadioList`. */
export function Segments<T extends string>({
  legend,
  hint,
  segments,
  value,
  onChange,
}: {
  legend: string;
  hint?: string;
  segments: readonly Segment<T>[];
  value: T;
  onChange: (value: T) => void;
}): React.JSX.Element {
  return (
    <View style={styles.group}>
      <Body tone="strong">{legend}</Body>
      <View accessibilityRole="radiogroup" accessibilityLabel={legend} style={styles.row}>
        {segments.map((segment) => {
          const isChosen = segment.value === value;
          return (
            <Pressable
              key={segment.value}
              accessibilityRole="radio"
              accessibilityLabel={segment.accessibilityLabel ?? segment.label}
              accessibilityState={{ checked: isChosen, disabled: segment.isDisabled ?? false }}
              disabled={segment.isDisabled ?? false}
              onPress={() => onChange(segment.value)}
              style={({ pressed }) => [
                styles.segment,
                isChosen && styles.chosen,
                pressed && styles.pressed,
                segment.isDisabled && styles.disabled,
              ]}
            >
              <Text style={[styles.label, isChosen && styles.chosenLabel]}>{segment.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {hint ? <Body tone="muted">{hint}</Body> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  segment: {
    flexGrow: 1,
    minHeight: TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors["tavern-600"],
    backgroundColor: colors["tavern-800"],
  },
  chosen: { borderColor: colors["gold-400"], backgroundColor: colors["gold-400"] },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
  label: { fontFamily: fonts.bodyStrong, fontSize: 15, color: colors["parchment-100"] },
  chosenLabel: { color: colors.ink },
});
