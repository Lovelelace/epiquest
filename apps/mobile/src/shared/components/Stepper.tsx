import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, TOUCH_TARGET } from "../theme";
import { Body } from "./Text";

/** A number changed one by one with two buttons. */
export function Stepper({
  label,
  name = label.toLowerCase(),
  value,
  text = String(value),
  min,
  max,
  isDisabled = false,
  onChange,
}: {
  label: string;
  /** The name read with the buttons: "Increase the bonus". */
  name?: string;
  value: number;
  /** The value as it is written, for example with its sign. */
  text?: string;
  min: number;
  max: number;
  isDisabled?: boolean;
  onChange: (value: number) => void;
}): React.JSX.Element {
  const button = (change: 1 | -1) => {
    const next = value + change;
    const isOff = isDisabled || next < min || next > max;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${change === 1 ? "Increase" : "Decrease"} ${name}`}
        accessibilityState={{ disabled: isOff }}
        disabled={isOff}
        onPress={() => onChange(next)}
        style={({ pressed }) => [
          styles.button,
          pressed && styles.pressed,
          isOff && styles.disabled,
        ]}
      >
        <Text style={styles.sign}>{change === 1 ? "+" : "−"}</Text>
      </Pressable>
    );
  };
  return (
    <View style={styles.line}>
      <Body tone="strong" style={styles.label}>
        {label}
      </Body>
      {button(-1)}
      <Text
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${label} ${value}`}
        style={styles.value}
      >
        {text}
      </Text>
      {button(1)}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", gap: 8 },
  label: { flex: 1 },
  button: {
    width: TOUCH_TARGET,
    minHeight: TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors["tavern-600"],
    backgroundColor: colors["tavern-800"],
  },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
  sign: { fontFamily: fonts.bodyStrong, fontSize: 22, color: colors["parchment-100"] },
  value: {
    minWidth: 48,
    textAlign: "center",
    fontFamily: fonts.bodyStrong,
    fontSize: 22,
    color: colors["parchment-50"],
  },
});
