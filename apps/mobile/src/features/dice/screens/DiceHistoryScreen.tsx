import { paletteSetupFor } from "@epiquest/rules";
import type { DiceRoll } from "@epiquest/schemas";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { errorMessage } from "../../../shared/api";
import { Alert, Body, Button, Card, Screen } from "../../../shared/components";
import { colors, fonts } from "../../../shared/theme";
import { getDiceRolls } from "../api";

/** Past rolls, newest first, page by page. */
export default function DiceHistoryScreen(): React.JSX.Element {
  const router = useRouter();
  const [rolls, setRolls] = useState<DiceRoll[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [failure, setFailure] = useState("");

  const load = useCallback(async (before?: string) => {
    setIsLoading(true);
    setFailure("");
    try {
      const page = await getDiceRolls(before);
      setRolls((known) => (before === undefined ? page.rolls : [...known, ...page.rolls]));
      setCursor(page.nextCursor);
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Screen hasHeader>
      {rolls.map((roll) => (
        <Past
          key={roll.id}
          roll={roll}
          onAgain={() =>
            router.dismissTo({
              pathname: "/dice",
              // `again` changes each time: the same roll can be picked twice in a row.
              params: { again: String(Date.now()), expression: roll.expression },
            })
          }
        />
      ))}
      {failure ? (
        <Alert tone="error" title={failure} />
      ) : !isLoading && rolls.length === 0 ? (
        <Alert title="No rolls yet." />
      ) : null}
      {isLoading ? (
        <Alert title="Loading the rolls…" />
      ) : failure || cursor ? (
        <Button
          label={failure ? "Try again" : "Show more"}
          variant="secondary"
          onPress={() => void load(cursor ?? undefined)}
        />
      ) : null}
    </Screen>
  );
}

const time = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function Past({ roll, onAgain }: { roll: DiceRoll; onAgain: () => void }): React.JSX.Element {
  return (
    <Card>
      <View accessible style={styles.head}>
        <View style={styles.text}>
          <Body tone="strong">
            {roll.label ? `${roll.label}: ${roll.expression}` : roll.expression}
          </Body>
          <Body tone="muted">{time.format(new Date(roll.rolledAt))}</Body>
          <Body tone="muted">{roll.detail}</Body>
        </View>
        <Text accessibilityLabel={`Total ${roll.total}`} style={styles.total}>
          {roll.total}
        </Text>
      </View>
      {/* The palette cannot rebuild every roll (rerolls, multiplication…): no button then. */}
      {paletteSetupFor(roll.expression) ? (
        <Button
          label="Use these dice"
          accessibilityLabel={`Use these dice: ${roll.expression}`}
          variant="quiet"
          onPress={onAgain}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  text: { flex: 1 },
  total: { fontFamily: fonts.display, fontSize: 32, color: colors["gold-400"] },
});
