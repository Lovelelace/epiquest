import type { ComponentRef, ReactNode, Ref } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "../theme";

/**
 * A screen of the app: the dark ground and a column that scrolls, so that large text sizes
 * never cut anything (A11Y-18), and that stays above the keyboard.
 * - `hasHeader`: the navigation bar is above it, with the title.
 * - `top`: stays visible above the column (the game table's map).
 * - `footer`: stays visible under the column, for the screen's main action.
 */
export function Screen({
  children,
  hasHeader = false,
  top,
  footer,
  scrollRef,
}: {
  children: ReactNode;
  hasHeader?: boolean;
  top?: ReactNode;
  footer?: ReactNode;
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
}): React.JSX.Element {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.ground}>
      {top}
      <ScrollView
        {...(scrollRef ? { ref: scrollRef } : {})}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingTop: hasHeader ? 24 : insets.top + 24 }]}
      >
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  ground: { flex: 1, backgroundColor: colors["tavern-950"] },
  footer: {
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors["tavern-600"],
    backgroundColor: colors["tavern-900"],
  },
  content: { gap: 20, paddingHorizontal: 20, paddingBottom: 32 },
});
