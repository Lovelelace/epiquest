import type { DieKind, PhysicalResult } from "@epiquest/rules";
import { useEffect, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, fonts, trayColors } from "../../../shared/theme";
import { dieSize } from "./die-size";
import { DieShape } from "./DieShape";

export interface DiceTrayProps {
  /** The dice in the tray, in the order of the results. */
  kinds: readonly DieKind[];
  /** The roll is made: the server is drawing the values. */
  isRolling: boolean;
  /** What each die shows, once the server has answered. */
  results: readonly PhysicalResult[] | null;
  /** The dice show their results: the total can be announced. Called once per roll. */
  onSettled: () => void;
}

/**
 * The dice on their tray. It only shows the values rolled by the server, and is hidden from
 * TalkBack: the screen writes the dice and the result.
 */
export function DiceTray({
  kinds,
  isRolling,
  results,
  onSettled,
}: DiceTrayProps): React.JSX.Element {
  const settled = useRef(onSettled);
  useEffect(() => {
    settled.current = onSettled;
  }, [onSettled]);

  useEffect(() => {
    if (results) settled.current();
  }, [results]);

  const size = dieSize(kinds.length);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.tray}
    >
      {kinds.map((kind, index) => {
        const result = results?.[index];
        return (
          <View key={index} style={[styles.die, result?.kept === false && styles.dropped]}>
            <DieShape kind={kind} size={size} />
            <Text
              allowFontScaling={false}
              style={[styles.value, { fontSize: size * 0.34, lineHeight: size }]}
            >
              {isRolling ? "" : (result?.label ?? "")}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tray: {
    minHeight: 220,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    alignContent: "center",
    justifyContent: "center",
    gap: 10,
    padding: 16,
    borderRadius: 12,
    borderWidth: 8,
    borderColor: trayColors.wood,
    backgroundColor: trayColors.felt,
    overflow: "hidden",
  },
  die: { alignItems: "center", justifyContent: "center" },
  dropped: { opacity: 0.45 },
  value: {
    position: "absolute",
    fontFamily: fonts.display,
    textAlign: "center",
    color: colors.ink,
  },
});
