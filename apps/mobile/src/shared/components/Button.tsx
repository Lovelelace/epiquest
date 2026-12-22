import { Pressable, StyleSheet, Text } from "react-native";
import { colors, fonts, TOUCH_TARGET } from "../theme";

/**
 * - `primary`: the screen's main action (gold).
 * - `secondary`: a second action beside it (gold outline).
 * - `quiet`: actions in a list or a panel.
 */
export type ButtonVariant = "primary" | "secondary" | "quiet";

interface ButtonProps {
  /** Visible text, also read by TalkBack. */
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  /** The action is running: the button is disabled and announced as busy. */
  busy?: boolean;
  /** A fuller name when the visible text needs context ("Open the sheet of Lyra"). */
  accessibilityLabel?: string;
}

export function Button({
  label,
  onPress,
  variant = "primary",
  disabled = false,
  busy = false,
  accessibilityLabel = label,
}: ButtonProps): React.JSX.Element {
  const isDisabled = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: isDisabled, busy }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && styles.pressed,
        isDisabled && styles.disabled,
      ]}
    >
      <Text style={[styles.label, { color: LABEL_COLORS[variant] }]}>{label}</Text>
    </Pressable>
  );
}

const LABEL_COLORS: Record<ButtonVariant, string> = {
  primary: colors.ink,
  secondary: colors["gold-400"],
  quiet: colors["parchment-100"],
};

const styles = StyleSheet.create({
  base: {
    minHeight: TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  primary: { backgroundColor: colors["gold-400"], borderColor: colors["gold-700"] },
  secondary: { backgroundColor: colors["tavern-800"], borderColor: colors["gold-400"] },
  quiet: { backgroundColor: colors["tavern-800"], borderColor: colors["tavern-600"] },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.6 },
  label: { fontFamily: fonts.bodyStrong, fontSize: 16, textAlign: "center" },
});
