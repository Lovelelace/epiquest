import {
  describeConditions,
  describeHealth,
  describePosition,
  type GridPosition,
  type PlayerToken,
  TOKEN_KIND_LABELS,
} from "@epiquest/schemas";
import { Pressable, StyleSheet } from "react-native";
import { Body, Card, SectionTitle } from "../../../shared/components";
import { colors, TOUCH_TARGET } from "../../../shared/theme";

/** The map's tokens in words (A11Y-11), the player's own first. A tap shows one on the map. */
export function TokenList({
  tokens,
  actingTokenId,
  onShow,
}: {
  tokens: readonly PlayerToken[];
  actingTokenId: string | null;
  onShow: (position: GridPosition) => void;
}): React.JSX.Element {
  const ordered = [...tokens].sort((a, b) => Number(b.isMine) - Number(a.isMine));
  return (
    <Card>
      <SectionTitle>On the map</SectionTitle>
      {ordered.length === 0 ? (
        <Body>No visible token.</Body>
      ) : (
        <Body tone="muted">Tap a token to find it on the map.</Body>
      )}
      {ordered.map((token) => {
        const name = `${token.name}${token.isMine ? " (yours)" : ""}`;
        const details = describe(token, token.id === actingTokenId);
        return (
          <Pressable
            key={token.id}
            accessibilityRole="button"
            accessibilityLabel={`${name}. ${details.join(". ")}`}
            accessibilityHint="Shows it on the map"
            onPress={() => onShow(token.position)}
            style={({ pressed }) => [
              styles.token,
              token.isMine && styles.mine,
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

function describe(token: PlayerToken, isActing: boolean): string[] {
  return [
    ...(isActing ? ["Acting now"] : []),
    TOKEN_KIND_LABELS[token.kind],
    describePosition(token.position),
    ...(token.health ? [describeHealth(token.health)] : []),
    ...(token.conditions.length > 0 ? [describeConditions(token.conditions)] : []),
  ];
}

const styles = StyleSheet.create({
  token: {
    minHeight: TOUCH_TARGET,
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors["tavern-600"],
    backgroundColor: colors["tavern-800"],
  },
  mine: { borderColor: colors["gold-400"] },
  pressed: { opacity: 0.8 },
});
