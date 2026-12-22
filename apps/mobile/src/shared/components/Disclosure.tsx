import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { type ReactNode, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { colors, TOUCH_TARGET } from "../theme";
import { Body } from "./Text";

/** Content folded under a button: help or details that would make the screen too long. */
export function Disclosure({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <View style={styles.block}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setIsOpen((open) => !open)}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Body tone="strong" style={styles.label}>
          {label}
        </Body>
        <MaterialCommunityIcons
          name={isOpen ? "chevron-up" : "chevron-down"}
          size={24}
          color={colors["gold-400"]}
        />
      </Pressable>
      {isOpen ? children : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 8 },
  button: { minHeight: TOUCH_TARGET, flexDirection: "row", alignItems: "center", gap: 8 },
  pressed: { opacity: 0.8 },
  label: { flex: 1, color: colors["gold-400"] },
});
