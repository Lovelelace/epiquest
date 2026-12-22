import type { ComponentRef, Ref } from "react";
import { StyleSheet, TextInput, type TextInputProps, View } from "react-native";
import { colors, fonts, TOUCH_TARGET } from "../theme";
import { Body } from "./Text";

interface TextFieldProps extends Omit<
  TextInputProps,
  "accessibilityLabel" | "accessibilityHint" | "ref"
> {
  label: string;
  /** Help under the field, read after its name by TalkBack. */
  hint?: string;
  /** Message of the field in error, read with it. */
  error?: string | undefined;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

/** A labelled text field. Its hint and its error are read with it, not after it. */
export function TextField({
  label,
  hint,
  error,
  style,
  ...props
}: TextFieldProps): React.JSX.Element {
  const help = [error ? `Error: ${error}` : "", hint ?? ""].filter(Boolean).join(" ");
  return (
    <View style={styles.field}>
      {/* The field already carries these texts: TalkBack would read them twice. */}
      <Body tone="strong" importantForAccessibility="no">
        {label}
      </Body>
      <TextInput
        accessibilityLabel={label}
        {...(help ? { accessibilityHint: help } : {})}
        placeholderTextColor={colors["parchment-400"]}
        cursorColor={colors["gold-400"]}
        style={[styles.input, error ? styles.invalid : null, style]}
        {...props}
      />
      {error ? (
        <Body tone="muted" importantForAccessibility="no" style={styles.error}>
          {error}
        </Body>
      ) : null}
      {hint ? (
        <Body tone="muted" importantForAccessibility="no">
          {hint}
        </Body>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  input: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors["tavern-600"],
    backgroundColor: colors["tavern-900"],
    color: colors["parchment-100"],
    fontFamily: fonts.body,
    fontSize: 16,
  },
  invalid: { borderColor: colors["danger-300"], borderWidth: 2 },
  error: { color: colors["danger-300"] },
});
