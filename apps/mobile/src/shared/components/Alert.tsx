import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { colors } from "../theme";
import { Body } from "./Text";

/**
 * A message in a frame, read by TalkBack when it appears: `error` interrupts, the others wait
 * for the current sentence to end.
 */
export type AlertTone = "info" | "error" | "success";

export function Alert({
  tone = "info",
  title,
  children,
}: {
  tone?: AlertTone;
  title: string;
  children?: ReactNode;
}): React.JSX.Element {
  return (
    <View
      accessible
      accessibilityLiveRegion={tone === "error" ? "assertive" : "polite"}
      {...(tone === "error" ? { accessibilityRole: "alert" as const } : {})}
      style={[styles.frame, { borderColor: BORDERS[tone] }]}
    >
      <Body tone="strong" style={{ color: TITLES[tone] }}>
        {title}
      </Body>
      {children ? <Body>{children}</Body> : null}
    </View>
  );
}

const BORDERS: Record<AlertTone, string> = {
  info: colors["tavern-600"],
  error: colors["danger-600"],
  success: colors["success-300"],
};

const TITLES: Record<AlertTone, string> = {
  info: colors["parchment-50"],
  error: colors["danger-300"],
  success: colors["success-300"],
};

const styles = StyleSheet.create({
  frame: {
    gap: 4,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    backgroundColor: colors["tavern-850"],
  },
});
