import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { D20Mode, RollVisibility } from "@epiquest/schemas";
import { VISIBILITY_LABELS } from "@epiquest/character-guide";
import { Pressable, StyleSheet } from "react-native";
import { Body, Card, Disclosure, RadioList, Segments } from "../../../../shared/components";
import { colors, TOUCH_TARGET } from "../../../../shared/theme";
import type { SheetState } from "../../use-sheet";

/** A roll of the sheet: its name, its modifier, and a tap to make it. */
export function RollRow({
  label,
  value,
  sheet,
  kind,
  rollKey,
}: {
  label: string;
  value: string;
  sheet: SheetState;
  kind: Parameters<SheetState["roll"]>[0]["kind"];
  /** Ability, skill or weapon; none for the initiative. */
  rollKey?: string;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Roll ${label}, ${value}`}
      accessibilityState={{ disabled: sheet.isBusy }}
      disabled={sheet.isBusy}
      onPress={() => void sheet.roll({ kind, ...(rollKey ? { key: rollKey } : {}) })}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <MaterialCommunityIcons name="dice-d20-outline" size={22} color={colors["gold-400"]} />
      <Body style={styles.label}>{label}</Body>
      <Body tone="strong">{value}</Body>
    </Pressable>
  );
}

const MODES: { value: D20Mode; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "advantage", label: "Advantage" },
  { value: "disadvantage", label: "Disadvantage" },
];
const VISIBILITIES: RollVisibility[] = ["public", "private", "hidden"];

/** How the next d20 is rolled, and who sees the rolls. */
export function RollOptions({ sheet }: { sheet: SheetState }): React.JSX.Element {
  return (
    <Card>
      <Segments
        legend="Next d20 roll"
        segments={MODES}
        value={sheet.mode}
        onChange={sheet.setMode}
      />
      <Disclosure label={`Who sees the rolls: ${VISIBILITY_LABELS[sheet.visibility]}`}>
        <RadioList
          legend="Roll visibility"
          options={VISIBILITIES.map((value) => ({ value, label: VISIBILITY_LABELS[value] }))}
          value={sheet.visibility}
          onChange={(value) =>
            sheet.setVisibility(VISIBILITIES.find((item) => item === value) ?? "public")
          }
        />
      </Disclosure>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: TOUCH_TARGET,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors["tavern-600"],
    backgroundColor: colors["tavern-800"],
  },
  pressed: { opacity: 0.8 },
  label: { flex: 1 },
});
