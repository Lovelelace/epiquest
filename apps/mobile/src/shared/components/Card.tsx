import { StyleSheet, View, type ViewProps } from "react-native";
import { colors } from "../theme";

/** A framed block of a screen: a form, a character, a section. */
export function Card({ style, ...props }: ViewProps): React.JSX.Element {
  return <View style={[styles.card, style]} {...props} />;
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors["tavern-600"],
    backgroundColor: colors["tavern-750"],
  },
});
