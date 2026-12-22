import {
  canAddDie,
  canUseAdvantage,
  type DicePool,
  EMPTY_POOL,
  MAX_BONUS,
  MAX_TRAY_DICE,
  PALETTE_DICE,
  type RollMode,
} from "@epiquest/rules";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Body, Button, Card, SectionTitle, Stepper } from "../../../shared/components";
import { colors, fonts, TOUCH_TARGET } from "../../../shared/theme";
import { DieShape } from "./DieShape";

const MODES: { mode: RollMode; label: string }[] = [
  { mode: "normal", label: "Normal" },
  { mode: "advantage", label: "Advantage" },
  { mode: "disadvantage", label: "Disadvantage" },
];

interface DicePaletteProps {
  pool: DicePool;
  bonus: number;
  mode: RollMode;
  disabled: boolean;
  onPoolChange: (pool: DicePool) => void;
  onBonusChange: (bonus: number) => void;
  onModeChange: (mode: RollMode) => void;
}

/** Choice of dice to roll: one button per die, the bonus, and advantage for a single d20. */
export function DicePalette(props: DicePaletteProps): React.JSX.Element {
  const { pool, bonus, mode, disabled, onPoolChange, onBonusChange, onModeChange } = props;
  const isFull = PALETTE_DICE.every((die) => !canAddDie(pool, die, mode));
  return (
    <Card>
      <SectionTitle>Your dice</SectionTitle>
      <View style={styles.dice}>
        {PALETTE_DICE.map((die) => {
          const isDisabled = disabled || !canAddDie(pool, die, mode);
          return (
            <Pressable
              key={die}
              accessibilityRole="button"
              accessibilityLabel={`Add a d${die}`}
              accessibilityValue={{ text: `${pool[die]} in the tray` }}
              accessibilityState={{ disabled: isDisabled }}
              disabled={isDisabled}
              onPress={() => onPoolChange({ ...pool, [die]: pool[die] + 1 })}
              style={({ pressed }) => [
                styles.control,
                styles.die,
                pressed && styles.pressed,
                isDisabled && styles.disabled,
              ]}
            >
              <DieShape kind={die} size={36} />
              <Text style={styles.label}>{`d${die}`}</Text>
              {pool[die] > 0 ? (
                <View style={styles.count}>
                  <Text style={styles.countText}>{pool[die]}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      {isFull ? <Body tone="muted">{`Tray full: ${MAX_TRAY_DICE} dice at most.`}</Body> : null}
      <Button
        label="Clear the tray"
        variant="quiet"
        disabled={disabled}
        onPress={() => {
          onPoolChange(EMPTY_POOL);
          onModeChange("normal");
        }}
      />
      <Stepper
        label="Bonus"
        name="the bonus"
        value={bonus}
        text={bonus > 0 ? `+${bonus}` : String(bonus).replace("-", "−")}
        min={-MAX_BONUS}
        max={MAX_BONUS}
        isDisabled={disabled}
        onChange={onBonusChange}
      />
      <Mode {...props} />
    </Card>
  );
}

function Mode({ pool, mode, disabled, onModeChange }: DicePaletteProps): React.JSX.Element {
  const hasAdvantage = canUseAdvantage(pool);
  return (
    <View style={styles.group}>
      <Body tone="strong">d20 roll</Body>
      <View accessibilityRole="radiogroup" style={styles.modes}>
        {MODES.map(({ mode: option, label }) => {
          const isChosen = mode === option;
          const isDisabled = disabled || (option !== "normal" && !hasAdvantage);
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ checked: isChosen, disabled: isDisabled }}
              disabled={isDisabled}
              onPress={() => onModeChange(option)}
              style={({ pressed }) => [
                styles.control,
                styles.mode,
                isChosen && styles.chosen,
                pressed && styles.pressed,
                isDisabled && styles.disabled,
              ]}
            >
              <Text style={[styles.label, isChosen && styles.chosenLabel]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Body tone="muted">
        {hasAdvantage
          ? "Advantage rolls 2d20 and keeps the higher; disadvantage keeps the lower."
          : "Advantage and disadvantage: with exactly one d20 in the tray."}
      </Body>
    </View>
  );
}

const styles = StyleSheet.create({
  dice: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  control: {
    minHeight: TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors["tavern-600"],
    backgroundColor: colors["tavern-800"],
  },
  die: { flexGrow: 1, flexBasis: "22%", gap: 4, paddingVertical: 8 },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
  label: { fontFamily: fonts.bodyStrong, fontSize: 15, color: colors["parchment-100"] },
  count: {
    position: "absolute",
    top: 4,
    right: 4,
    minWidth: 24,
    paddingHorizontal: 6,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: colors["gold-400"],
  },
  countText: { fontFamily: fonts.bodyStrong, fontSize: 14, color: colors.ink },
  group: { gap: 8 },
  modes: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  mode: { flexGrow: 1, paddingHorizontal: 10 },
  chosen: { borderColor: colors["gold-400"], backgroundColor: colors["gold-400"] },
  chosenLabel: { color: colors.ink },
});
