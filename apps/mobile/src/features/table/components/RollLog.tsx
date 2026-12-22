import type { PlayerTableView } from "@epiquest/schemas";
import { StyleSheet, View } from "react-native";
import { Body, Card, SectionTitle } from "../../../shared/components";

const SHOWN_ROLLS = 10;

/** The last public rolls of the table, newest first. */
export function RollLog({ rolls }: { rolls: PlayerTableView["rolls"] }): React.JSX.Element {
  const latest = rolls.slice(-SHOWN_ROLLS).reverse();
  return (
    <Card>
      <SectionTitle>Rolls at the table</SectionTitle>
      {latest.length === 0 ? <Body>No roll yet.</Body> : null}
      {latest.map((roll) => (
        <View key={roll.id} accessible style={styles.roll}>
          <Body tone="strong" style={styles.total}>
            {roll.total}
          </Body>
          <View style={styles.text}>
            <Body>{`${roll.author.name}: ${roll.label}`}</Body>
            <Body tone="muted">{roll.detail}</Body>
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  roll: { flexDirection: "row", gap: 12 },
  total: { minWidth: 36, fontSize: 20, textAlign: "right" },
  text: { flex: 1 },
});
