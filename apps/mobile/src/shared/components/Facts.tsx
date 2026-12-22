import { StyleSheet, View } from "react-native";
import { Body } from "./Text";

/** Labels and their values, one per line. TalkBack reads each line in one go. */
export function Facts({
  facts,
}: {
  facts: readonly { label: string; value: string }[];
}): React.JSX.Element {
  return (
    <View style={styles.list}>
      {facts.map(({ label, value }) => (
        <View key={label} accessible style={styles.line}>
          <Body tone="muted" style={styles.label}>
            {label}
          </Body>
          <Body style={styles.value}>{value}</Body>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  line: { flexDirection: "row", flexWrap: "wrap", columnGap: 12 },
  label: { minWidth: 110, flexShrink: 0, lineHeight: 24 },
  value: { flex: 1, minWidth: 150 },
});
