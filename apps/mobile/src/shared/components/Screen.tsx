import type { ReactNode } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "../theme";

/**
 * A screen of the app: the dark ground and a column that scrolls, so that large text sizes
 * never cut anything (A11Y-18), and that stays above the keyboard. `hasHeader`: the navigation bar is above it, with the title.
 */
export function Screen({
  children,
  hasHeader = false,
}: {
  children: ReactNode;
  hasHeader?: boolean;
}): React.JSX.Element {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.ground}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingTop: hasHeader ? 24 : insets.top + 24 }]}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  ground: { flex: 1, backgroundColor: colors["tavern-950"] },
  content: { gap: 20, paddingHorizontal: 20, paddingBottom: 32 },
});
