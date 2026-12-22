import {
  describeCombat,
  describeConditions,
  describeHealth,
  type GridPosition,
  orderedCombatants,
  type PlayerTableView,
} from "@epiquest/schemas";
import { Pressable, StyleSheet } from "react-native";
import { Body, Card, SectionTitle } from "../../../shared/components";
import { colors, TOUCH_TARGET } from "../../../shared/theme";

/** The combat as the players see it: the round, and who acts in which order. */
export function TurnOrder({
  view,
  onShow,
}: {
  view: PlayerTableView;
  onShow: (position: GridPosition) => void;
}): React.JSX.Element {
  const { combat, tokens } = view;
  const byId = new Map(tokens.map((token) => [token.id, token]));
  return (
    <Card>
      <SectionTitle>Turn order</SectionTitle>
      <Body>{describeCombat(combat, tokens)}</Body>
      {(combat ? orderedCombatants(combat, tokens) : []).map((combatant, index) => {
        const token = byId.get(combatant.tokenId);
        const name = `${index + 1}. ${combatant.name}${token?.isMine ? " (yours)" : ""}`;
        const details = [
          ...(combatant.isActing ? ["Acting now"] : []),
          combatant.initiative === null
            ? "Initiative not rolled"
            : `Initiative ${combatant.initiative}`,
          ...(token?.health ? [describeHealth(token.health)] : []),
          ...(token?.conditions.length ? [describeConditions(token.conditions)] : []),
        ];
        return (
          <Pressable
            key={combatant.tokenId}
            accessibilityRole="button"
            accessibilityLabel={`${name}. ${details.join(". ")}`}
            accessibilityHint="Shows it on the map"
            disabled={!token}
            onPress={() => token && onShow(token.position)}
            style={({ pressed }) => [
              styles.combatant,
              combatant.isActing && styles.acting,
              pressed && styles.pressed,
            ]}
          >
            <Body tone="strong">{name}</Body>
            <Body tone="muted">{details.join(" · ")}</Body>
          </Pressable>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  combatant: {
    minHeight: TOUCH_TARGET,
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors["tavern-600"],
    backgroundColor: colors["tavern-800"],
  },
  acting: { borderColor: colors["gold-400"], backgroundColor: colors["tavern-850"] },
  pressed: { opacity: 0.8 },
});
