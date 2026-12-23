import type { DiceRoll } from "@epiquest/schemas";
import { StyleSheet, Text, View } from "react-native";
import { Body } from "../../../shared/components";
import { colors, fonts } from "../../../shared/theme";

/**
 * Total and detail of the last roll. The frame stays in place without a roll, so that TalkBack
 * notices the result when it is written (A11Y-10) and nothing moves on the screen.
 */
export function RollSummary({ roll }: { roll: DiceRoll | null }): React.JSX.Element {
  return (
    <View
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={roll ? `Total ${roll.total}. ${roll.detail}` : "No result yet"}
      style={styles.summary}
    >
      {roll ? (
        <>
          <Text style={styles.total}>{roll.total}</Text>
          <Body tone="muted" style={styles.detail}>
            {roll.detail}
          </Body>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { minHeight: 84, alignItems: "center", justifyContent: "center" },
  total: { fontFamily: fonts.display, fontSize: 48, color: colors["gold-400"] },
  detail: { textAlign: "center" },
});
