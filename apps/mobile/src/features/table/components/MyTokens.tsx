import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { cellKey } from "@epiquest/rules";
import {
  describeDistance,
  describePosition,
  type GridPosition,
  type PlayerTableView,
  type PlayerToken,
  walkPermission,
} from "@epiquest/schemas";
import type { ComponentProps } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Body, Button, Card, SectionTitle } from "../../../shared/components";
import { colors, TOUCH_TARGET } from "../../../shared/theme";
import type { Walk } from "../use-walk";

/**
 * The player's own tokens and the movement they have left. Buttons walk them one cell at a time:
 * the same as tapping the map, for whoever cannot see it or aim at a cell (A11Y-05).
 */
export function MyTokens({
  view,
  walk,
}: {
  view: PlayerTableView;
  walk: Walk;
}): React.JSX.Element | null {
  const mine = view.tokens.filter((token) => token.isMine);
  if (mine.length === 0) return null;
  return (
    <Card>
      <SectionTitle>{mine.length === 1 ? "My token" : "My tokens"}</SectionTitle>
      <Body tone="muted">
        {view.playersMoveTokens
          ? "Tap your token (★) on the map, then a highlighted cell. Or move it from here."
          : "In this game, only the GM moves the tokens."}
      </Body>
      {mine.map((token) => (
        <MyToken key={token.id} token={token} view={view} walk={walk} />
      ))}
    </Card>
  );
}

function MyToken({
  token,
  view,
  walk,
}: {
  token: PlayerToken;
  view: PlayerTableView;
  walk: Walk;
}): React.JSX.Element {
  const isSelected = walk.selected?.id === token.id;
  const permission = walkPermission(view, token);
  return (
    <View style={styles.token}>
      <View accessible>
        <Body tone="strong">{token.name}</Body>
        <Body tone="muted">{describePosition(token.position)}</Body>
        {token.movement ? (
          <Body tone="muted">
            {`Movement left: ${describeDistance(token.movement.left)} of ${describeDistance(token.movement.speed)}`}
          </Body>
        ) : null}
      </View>
      {view.playersMoveTokens ? (
        <Button
          label={isSelected ? "Stop moving" : "Move"}
          accessibilityLabel={isSelected ? `Stop moving ${token.name}` : `Move ${token.name}`}
          variant={isSelected ? "secondary" : "quiet"}
          onPress={() => walk.select(isSelected ? null : token)}
        />
      ) : null}
      {isSelected && !permission.ok ? <Body>{permission.reason}</Body> : null}
      {isSelected && permission.ok ? <Steps token={token} walk={walk} /> : null}
    </View>
  );
}

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

/** The eight directions, as they are laid out; the middle one is the token. */
const STEPS: ({ label: string; icon: IconName; column: number; row: number } | null)[] = [
  { label: "Up left", icon: "arrow-top-left", column: -1, row: -1 },
  { label: "Up", icon: "arrow-up", column: 0, row: -1 },
  { label: "Up right", icon: "arrow-top-right", column: 1, row: -1 },
  { label: "Left", icon: "arrow-left", column: -1, row: 0 },
  null,
  { label: "Right", icon: "arrow-right", column: 1, row: 0 },
  { label: "Down left", icon: "arrow-bottom-left", column: -1, row: 1 },
  { label: "Down", icon: "arrow-down", column: 0, row: 1 },
  { label: "Down right", icon: "arrow-bottom-right", column: 1, row: 1 },
];

function Steps({ token, walk }: { token: PlayerToken; walk: Walk }): React.JSX.Element {
  return (
    <View style={styles.steps}>
      {STEPS.map((step, index) => {
        if (!step) return <View key={index} style={styles.step} />;
        const to: GridPosition = {
          column: token.position.column + step.column,
          row: token.position.row + step.row,
        };
        const isOff = walk.isWalking || !walk.reachable?.has(cellKey(to));
        return (
          <Pressable
            key={step.label}
            accessibilityRole="button"
            accessibilityLabel={`${step.label}, one cell`}
            accessibilityState={{ disabled: isOff }}
            disabled={isOff}
            onPress={() => walk.walkTo(to)}
            style={({ pressed }) => [
              styles.step,
              styles.button,
              pressed && styles.pressed,
              isOff && styles.disabled,
            ]}
          >
            <MaterialCommunityIcons name={step.icon} size={24} color={colors["parchment-100"]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const GAP = 6;
const styles = StyleSheet.create({
  token: { gap: 8 },
  steps: {
    width: 3 * TOUCH_TARGET + 2 * GAP,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: GAP,
    alignSelf: "center",
  },
  step: { width: TOUCH_TARGET, height: TOUCH_TARGET },
  button: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors["tavern-600"],
    backgroundColor: colors["tavern-800"],
  },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.35 },
});
