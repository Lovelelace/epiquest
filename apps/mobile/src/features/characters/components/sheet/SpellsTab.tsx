import { ABILITY_NAMES, signed, spellSlotCounts } from "@epiquest/character-guide";
import type { Character } from "@epiquest/schemas";
import { StyleSheet, View } from "react-native";
import { Body, Button, Card, Facts, SectionTitle } from "../../../../shared/components";
import type { SheetTabProps } from "../../use-sheet";

/** Spell slots to use and get back, then the spells. Only for a character who casts spells. */
export function SpellsTab({ character, sheet }: SheetTabProps): React.JSX.Element {
  const { spellcasting } = character.statistics;
  const slots = spellSlotCounts(character);
  return (
    <>
      <Card>
        <SectionTitle>Spell slots</SectionTitle>
        {slots.length === 0 ? <Body>No spell slot at this level yet.</Body> : null}
        {slots.map(({ slot, label, total, left }) => (
          <View key={slot} style={styles.slot}>
            <Body tone="strong">{`${label}: ${left} of ${total} left`}</Body>
            <View style={styles.buttons}>
              <View style={styles.button}>
                <Button
                  label="Use"
                  accessibilityLabel={`Use a slot: ${label}`}
                  variant="secondary"
                  disabled={sheet.isBusy || left === 0}
                  onPress={() =>
                    void sheet.act(
                      { type: "spell-slot", slot, change: "spend" },
                      `${label}: slot used.`,
                    )
                  }
                />
              </View>
              <View style={styles.button}>
                <Button
                  label="Get back"
                  accessibilityLabel={`Get a slot back: ${label}`}
                  variant="quiet"
                  disabled={sheet.isBusy || left === total}
                  onPress={() =>
                    void sheet.act(
                      { type: "spell-slot", slot, change: "recover" },
                      `${label}: slot recovered.`,
                    )
                  }
                />
              </View>
            </View>
          </View>
        ))}
      </Card>
      <Card>
        <SectionTitle>Spells</SectionTitle>
        <Facts
          facts={[
            ...(spellcasting
              ? [
                  { label: "Ability", value: ABILITY_NAMES[spellcasting.ability] },
                  { label: "Save DC", value: String(spellcasting.saveDc) },
                  { label: "Attack", value: signed(spellcasting.attackBonus) },
                ]
              : []),
            {
              label: "Cantrips",
              value: character.cantrips.map(({ name }) => name).join(", ") || "None",
            },
            ...byLevel(character.spells),
          ]}
        />
      </Card>
    </>
  );
}

function byLevel(spells: Character["spells"]): { label: string; value: string }[] {
  const levels = [...new Set(spells.map(({ level }) => level))].sort((a, b) => a - b);
  return levels.map((level) => ({
    label: `Level ${level}`,
    value: spells.flatMap((spell) => (spell.level === level ? [spell.name] : [])).join(", "),
  }));
}

const styles = StyleSheet.create({
  slot: { gap: 8 },
  buttons: { flexDirection: "row", gap: 8 },
  button: { flex: 1 },
});
