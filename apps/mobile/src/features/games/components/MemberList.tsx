import { describeCharacter } from "@epiquest/character-guide";
import type { Campaign, CampaignMember } from "@epiquest/schemas";
import { StyleSheet, View } from "react-native";
import { Body, Button, Card, Disclosure, SectionTitle } from "../../../shared/components";

export type MemberAction = "make-gm" | "remove" | "ban";

const ACTIONS: readonly { action: MemberAction; label: string }[] = [
  { action: "make-gm", label: "Make GM" },
  { action: "remove", label: "Remove" },
  { action: "ban", label: "Remove and block" },
];

/** Who is in the game; the GM can also change who is. */
export function MemberList({
  game,
  selfId,
  isBusy,
  onAction,
  onSeeSheet,
}: {
  game: Campaign;
  selfId: string;
  isBusy: boolean;
  onAction: (action: MemberAction, member: CampaignMember) => void;
  onSeeSheet: (member: CampaignMember) => void;
}): React.JSX.Element {
  const playerCount = game.members.filter((member) => member.role === "player").length;
  return (
    <Card>
      <SectionTitle>Players</SectionTitle>
      <Body tone="muted">{`${playerCount} of ${game.maxPlayers} players`}</Body>
      {game.members.map((member) => (
        <View key={member.userId} style={styles.member}>
          <View accessible>
            <Body tone="strong">
              {member.displayName}
              {member.userId === selfId ? " (you)" : ""}
            </Body>
            <Body tone="muted">{describeMember(member)}</Body>
          </View>
          {member.character ? (
            <Button
              label="See the sheet"
              accessibilityLabel={`See the sheet of ${member.character.name}`}
              variant="quiet"
              onPress={() => onSeeSheet(member)}
            />
          ) : null}
          {game.myRole === "gm" && member.role === "player" ? (
            <Disclosure label={`Manage ${member.displayName}`}>
              {ACTIONS.map(({ action, label }) => (
                <Button
                  key={action}
                  label={label}
                  accessibilityLabel={`${label}: ${member.displayName}`}
                  variant="quiet"
                  disabled={isBusy}
                  onPress={() => onAction(action, member)}
                />
              ))}
            </Disclosure>
          ) : null}
        </View>
      ))}
    </Card>
  );
}

function describeMember({ role, character }: CampaignMember): string {
  if (role === "gm") return "Game master";
  if (!character) return "Player, no character chosen yet";
  return `Plays ${character.name}, ${describeCharacter(character)}`;
}

const styles = StyleSheet.create({ member: { gap: 4 } });
