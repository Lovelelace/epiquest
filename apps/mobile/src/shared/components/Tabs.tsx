import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, TOUCH_TARGET } from "../theme";

/** Views of the same screen, one at a time. */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}): React.JSX.Element {
  return (
    <View accessibilityRole="tablist" style={styles.bar}>
      {tabs.map((tab) => {
        const isSelected = tab.value === value;
        return (
          <Pressable
            key={tab.value}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: isSelected }}
            onPress={() => onChange(tab.value)}
            style={({ pressed }) => [
              styles.tab,
              isSelected && styles.selected,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.label, isSelected && styles.selectedLabel]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", backgroundColor: colors["tavern-900"] },
  tab: {
    flex: 1,
    minHeight: TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderBottomWidth: 3,
    borderBottomColor: colors["tavern-600"],
  },
  selected: { borderBottomColor: colors["gold-400"] },
  pressed: { opacity: 0.8 },
  label: { fontFamily: fonts.bodyStrong, fontSize: 15, color: colors["parchment-300"] },
  selectedLabel: { color: colors["gold-400"] },
});
