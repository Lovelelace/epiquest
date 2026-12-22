import { ABILITY_NAMES, formatModifier, mainStatistics, signed } from "@epiquest/character-guide";
import { ABILITIES } from "@epiquest/rules";
import type { DerivedStatisticsContract } from "@epiquest/schemas";
import { StyleSheet, Text, View } from "react-native";
import { Body, Card, SectionTitle } from "../../../shared/components";
import { colors, fonts } from "../../../shared/theme";

/** Main statistics and ability scores, computed by the server's rules engine. */
export function StatisticsSummary({
  statistics,
}: {
  statistics: DerivedStatisticsContract;
}): React.JSX.Element {
  return (
    <>
      <Card>
        <SectionTitle>Statistics</SectionTitle>
        <View style={styles.grid}>
          {mainStatistics(statistics).map(([label, value]) => (
            <Tile key={label} label={label} value={value} />
          ))}
        </View>
      </Card>
      <Card>
        <SectionTitle>Abilities</SectionTitle>
        <View style={styles.grid}>
          {ABILITIES.map((ability) => {
            const save = statistics.savingThrows[ability];
            return (
              <Tile
                key={ability}
                label={ABILITY_NAMES[ability]}
                value={formatModifier(statistics.abilityScores[ability])}
                detail={`Score ${statistics.abilityScores[ability]}, save ${signed(save.modifier)}${
                  save.proficiency === "none" ? "" : " (proficient)"
                }`}
              />
            );
          })}
        </View>
      </Card>
    </>
  );
}

/** A value and its name. TalkBack reads the name first. */
function Tile({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}): React.JSX.Element {
  return (
    <View
      accessible
      accessibilityLabel={[`${label}: ${value}`, detail].filter(Boolean).join(". ")}
      style={styles.tile}
    >
      <Body tone="muted" style={styles.center}>
        {label}
      </Body>
      <Text style={styles.value}>{value}</Text>
      {detail ? (
        <Body tone="muted" style={styles.center}>
          {detail}
        </Body>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tile: {
    flexGrow: 1,
    flexBasis: "44%",
    alignItems: "center",
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors["tavern-600"],
    backgroundColor: colors["tavern-800"],
  },
  value: { fontFamily: fonts.bodyStrong, fontSize: 24, color: colors["gold-400"] },
  center: { textAlign: "center" },
});
