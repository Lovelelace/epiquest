import { StyleSheet, Text, type TextProps } from "react-native";
import { colors, fonts } from "../theme";

/** The screen's title, read as a header by TalkBack. */
export function Title({ style, ...props }: TextProps): React.JSX.Element {
  return <Text accessibilityRole="header" style={[styles.title, style]} {...props} />;
}

/** A section's title inside a screen. */
export function SectionTitle({ style, ...props }: TextProps): React.JSX.Element {
  return <Text accessibilityRole="header" style={[styles.section, style]} {...props} />;
}

/**
 * - `default`: running text.
 * - `strong`: a label or a value that matters.
 * - `muted`: help and secondary information.
 */
export type BodyTone = "default" | "strong" | "muted";

export function Body({
  tone = "default",
  style,
  ...props
}: TextProps & { tone?: BodyTone }): React.JSX.Element {
  return <Text style={[styles[tone], style]} {...props} />;
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.display, fontSize: 28, color: colors["parchment-50"] },
  section: { fontFamily: fonts.display, fontSize: 20, color: colors["parchment-50"] },
  default: {
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 24,
    color: colors["parchment-100"],
  },
  strong: {
    fontFamily: fonts.bodyStrong,
    fontSize: 16,
    lineHeight: 24,
    color: colors["parchment-200"],
  },
  muted: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors["parchment-400"] },
});
