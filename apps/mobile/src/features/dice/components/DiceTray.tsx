import type { DieKind, PhysicalResult } from "@epiquest/rules";
import { type ExpoWebGLRenderingContext, GLView } from "expo-gl";
import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Body } from "../../../shared/components";
import { colors } from "../../../shared/theme";
import { useReducedMotion } from "../../../shared/use-reduced-motion";
import { TrayScene } from "../tray/scene";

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
 * The dice in 3D on their tray, drawn natively (OpenGL): picked up while the server draws the
 * values, then thrown back. It only shows the values rolled by the server, and is hidden from
 * TalkBack: the screen writes the dice and the result. Without animations when the user asks for
 * none (A11Y-15).
 */
export function DiceTray({
  kinds,
  isRolling,
  results,
  onSettled,
}: DiceTrayProps): React.JSX.Element {
  const isReduced = useReducedMotion();
  const [scene, setScene] = useState<TrayScene | null>(null);
  const [isUnavailable, setIsUnavailable] = useState(false);
  const settled = useRef(onSettled);
  useEffect(() => {
    settled.current = onSettled;
  }, [onSettled]);

  const start = useCallback((gl: ExpoWebGLRenderingContext) => {
    try {
      setScene(new TrayScene(gl));
    } catch (error) {
      console.warn("The 3D dice tray could not start.", error);
      // The result is written under the tray: the roll works without the drawing.
      setIsUnavailable(true);
    }
  }, []);
  useEffect(() => () => scene?.dispose(), [scene]);

  // The dice wait on the tray: at first, after a change of dice, and after a roll that failed.
  // `kinds` is a new array each time: `dice` tells whether the dice changed.
  const dice = kinds.join();
  const isWaiting = !isRolling && !results;
  useEffect(() => {
    if (isWaiting) scene?.setDice(kinds);
  }, [scene, dice, isWaiting]);

  useEffect(() => {
    if (isRolling && !isReduced) scene?.pickUp();
  }, [scene, isRolling, isReduced]);

  useEffect(() => {
    if (!results) return;
    let isCurrent = true;
    const settle = () => {
      if (isCurrent) settled.current();
    };
    if (scene && !isReduced) void scene.throwDice(results).then(settle);
    else {
      scene?.showResults(results);
      settle();
    }
    return () => {
      isCurrent = false;
    };
  }, [scene, isReduced, results]);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.tray}
    >
      {isUnavailable ? (
        <Body tone="muted">The 3D tray is not available on this phone.</Body>
      ) : (
        <GLView style={styles.view} onContextCreate={start} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tray: {
    height: 260,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors["tavern-950"],
  },
  view: { alignSelf: "stretch", flex: 1 },
});
