import { type Campaign, formatInviteCode } from "@epiquest/schemas";
import { Share, StyleSheet } from "react-native";
import { Body, Button, Card, SectionTitle } from "../../../shared/components";
import { colors } from "../../../shared/theme";
import { invitationMessage } from "../invitation";

/** The code to share, for every member; a new code and closing invitations, for the GM. */
export function InvitePanel({
  game,
  isBusy,
  onNewCode,
  onClose,
}: {
  game: Campaign;
  isBusy: boolean;
  onNewCode: () => void;
  onClose: () => void;
}): React.JSX.Element {
  const isGm = game.myRole === "gm";
  const code = game.inviteCode;

  if (code === null)
    return (
      <Card>
        <SectionTitle>Invitations are closed</SectionTitle>
        <Body>
          {isGm
            ? "Nobody can join. Open them again with a new code."
            : "The GM closed invitations: nobody can join for now."}
        </Body>
        {isGm ? <Button label="Open invitations" busy={isBusy} onPress={onNewCode} /> : null}
      </Card>
    );

  const message = invitationMessage(game, code, process.env.EXPO_PUBLIC_WEB_URL);
  return (
    <Card>
      <SectionTitle>{isGm ? "Invite players" : "Invite a friend"}</SectionTitle>
      <Body>Share this code. Players sign in, see the game, then join.</Body>
      <Body
        selectable
        tone="strong"
        // Letter by letter: read as a word, a code cannot be written down.
        accessibilityLabel={`Code ${[...code].join(" ")}`}
        style={styles.code}
      >
        {formatInviteCode(code)}
      </Body>
      <Button
        label="Share the invitation"
        // Closing the share sheet is not an error.
        onPress={() => void Share.share({ message }).catch(() => undefined)}
      />
      {isGm ? (
        <>
          <Button label="New code" variant="quiet" busy={isBusy} onPress={onNewCode} />
          <Button label="Close invitations" variant="quiet" busy={isBusy} onPress={onClose} />
          <Body tone="muted">A new code stops the old one from working.</Body>
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  code: {
    fontSize: 30,
    lineHeight: 40,
    letterSpacing: 3,
    textAlign: "center",
    color: colors["gold-400"],
  },
});
