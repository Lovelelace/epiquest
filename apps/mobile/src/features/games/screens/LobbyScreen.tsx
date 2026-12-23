import type { Account, Campaign, CampaignBan, CampaignMember } from "@epiquest/schemas";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ApiError, errorMessage } from "../../../shared/api";
import {
  Alert,
  Body,
  Button,
  Card,
  Disclosure,
  Facts,
  LoadError,
  Screen,
  SectionTitle,
  Title,
} from "../../../shared/components";
import { confirm } from "../../../shared/confirm";
import { useFresh } from "../../../shared/use-fresh";
import { RequireAccount } from "../../account";
import {
  banMember,
  chooseCharacter,
  closeInvitations,
  deleteGame,
  getGame,
  newInviteCode,
  removeMember,
  transferGm,
  unbanMember,
  updateGame,
} from "../api";
import { ChooseCharacter } from "../components/ChooseCharacter";
import { InvitePanel } from "../components/InvitePanel";
import { type MemberAction, MemberList } from "../components/MemberList";
import { SettingsForm } from "../components/SettingsForm";
import { useLobbyUpdates } from "../use-lobby-updates";

/** What the last action gave. */
interface Result {
  tone: "success" | "error";
  title: string;
}

/** A game's lobby: its players, invitation and settings, up to date while it is open. */
export default function LobbyScreen(): React.JSX.Element {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [result, setResult] = useState<Result | null>(null);
  return (
    <Screen
      hasHeader
      // Always in sight, wherever in the lobby the action was.
      footer={result ? <Alert {...result} /> : null}
    >
      <RequireAccount reason="Sign in to open this game.">
        {(account) => (
          <Lobby key={`${id} ${account.id}`} id={id} account={account} onResult={setResult} />
        )}
      </RequireAccount>
    </Screen>
  );
}

function Lobby({
  id,
  account,
  onResult,
}: {
  id: string;
  account: Account;
  onResult: (result: Result | null) => void;
}): React.JSX.Element {
  const router = useRouter();
  const { data: game, error, refresh } = useFresh(useCallback(() => getGame(id), [id]));
  useLobbyUpdates(id, refresh);
  const [isBusy, setIsBusy] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const goToGames = () => router.dismissTo("/games");

  // The news of leaving may come before its answer: not to be read as a removal.
  if (isLeaving) return <Alert title="Leaving the game…" />;
  // Not a member, or no longer one: the server answers the same.
  if (error instanceof ApiError && error.code === "CAMPAIGN_NOT_FOUND")
    return (
      <>
        <Alert title={game ? `You are no longer in ${game.name}.` : "Game not found"}>
          {game
            ? "The GM removed you, or deleted the game."
            : "It was deleted, or you are not one of its members."}
        </Alert>
        <Button label="Back to my games" onPress={goToGames} />
      </>
    );
  if (!game)
    return error ? (
      <LoadError message={errorMessage(error)} onRetry={refresh} />
    ) : (
      <Alert title="Loading the game…" />
    );

  /** Runs an action, says it is done and reads the game again. */
  async function run(action: () => Promise<unknown>, done: string) {
    setIsBusy(true);
    onResult(null);
    try {
      await action();
      onResult({ tone: "success", title: done });
      refresh();
    } catch (reason) {
      onResult({ tone: "error", title: errorMessage(reason) });
    } finally {
      setIsBusy(false);
    }
  }

  async function changeMember(action: MemberAction, member: CampaignMember) {
    const { question, apply, done } = MEMBER_ACTIONS[action](member.displayName);
    if (await confirm(question)) await run(() => apply(id, member.userId), done);
  }

  async function quit(isDeleting: boolean, name: string) {
    const isSure = await confirm(isDeleting ? deletion(name) : departure(name));
    if (!isSure) return;
    setIsLeaving(true);
    onResult(null);
    try {
      await (isDeleting ? deleteGame(id) : removeMember(id, account.id));
      goToGames();
    } catch (reason) {
      onResult({ tone: "error", title: errorMessage(reason) });
      setIsLeaving(false);
    }
  }

  const isGm = game.myRole === "gm";
  const playerCount = game.members.filter((member) => member.role === "player").length;
  return (
    <>
      <Title>{game.name}</Title>
      <Body tone="muted">{isGm ? "You are the GM of this game." : "You are a player."}</Body>
      {game.description ? <Body>{game.description}</Body> : null}
      {error ? <LoadError message={errorMessage(error)} onRetry={refresh} /> : null}
      <Button
        label={isGm ? "Open the player view" : "Join the table"}
        onPress={() => router.push({ pathname: "/table/[id]", params: { id } })}
      />
      {isGm ? <Body tone="muted">The GM's tools for the table are on the website.</Body> : null}

      {isGm ? null : (
        <ChooseCharacter
          chosen={game.members.find((member) => member.userId === account.id)?.character ?? null}
          isBusy={isBusy}
          onChoose={(characterId, done) => void run(() => chooseCharacter(id, characterId), done)}
        />
      )}
      <MemberList
        game={game}
        selfId={account.id}
        isBusy={isBusy}
        onAction={(action, member) => void changeMember(action, member)}
        onSeeSheet={({ userId }) =>
          router.push({ pathname: "/games/[id]/characters/[userId]", params: { id, userId } })
        }
      />
      <InvitePanel
        game={game}
        isBusy={isBusy}
        onNewCode={() => void run(() => newInviteCode(id), "New invite code drawn.")}
        onClose={() => void run(() => closeInvitations(id), "Invitations are closed.")}
      />
      {game.bans && game.bans.length > 0 ? (
        <BlockedPlayers
          bans={game.bans}
          isBusy={isBusy}
          onUnblock={(ban) =>
            void run(() => unbanMember(id, ban.userId), `${ban.displayName} was unblocked.`)
          }
        />
      ) : null}

      <SectionTitle>Settings</SectionTitle>
      <Settings game={game} />
      {isGm ? (
        <Disclosure label="Change the settings">
          <SettingsForm
            // Starts again from the saved values when they change on the server.
            key={JSON.stringify([
              game.name,
              game.description,
              game.maxPlayers,
              game.playersMoveTokens,
            ])}
            game={game}
            playerCount={playerCount}
            submitLabel="Save the settings"
            onSubmit={async (settings) => {
              onResult(null);
              await updateGame(id, settings);
              onResult({ tone: "success", title: "Settings saved." });
              refresh();
            }}
          />
        </Disclosure>
      ) : null}
      <Button
        label={isGm ? "Delete the game" : "Leave the game"}
        variant="quiet"
        disabled={isBusy}
        onPress={() => void quit(isGm, game.name)}
      />
    </>
  );
}

function Settings({ game }: { game: Campaign }): React.JSX.Element {
  return (
    <Card>
      <Facts
        facts={[
          { label: "Maximum players", value: String(game.maxPlayers) },
          { label: "Players move their own token", value: game.playersMoveTokens ? "Yes" : "No" },
        ]}
      />
    </Card>
  );
}

function BlockedPlayers({
  bans,
  isBusy,
  onUnblock,
}: {
  bans: readonly CampaignBan[];
  isBusy: boolean;
  onUnblock: (ban: CampaignBan) => void;
}): React.JSX.Element {
  return (
    <Card>
      <SectionTitle>Blocked players</SectionTitle>
      <Body tone="muted">Only you see this list. They cannot join with the code.</Body>
      {bans.map((ban) => (
        <Button
          key={ban.userId}
          label={`Unblock ${ban.displayName}`}
          variant="quiet"
          disabled={isBusy}
          onPress={() => onUnblock(ban)}
        />
      ))}
    </Card>
  );
}

/** What each action of the GM asks first, does, and says once done. */
const MEMBER_ACTIONS: Record<
  MemberAction,
  (name: string) => {
    question: Parameters<typeof confirm>[0];
    apply: (gameId: string, userId: string) => Promise<unknown>;
    done: string;
  }
> = {
  "make-gm": (name) => ({
    question: {
      title: `Make ${name} the GM?`,
      message: `${name} runs the game from now on; you become a player.`,
      confirmLabel: "Make GM",
    },
    apply: transferGm,
    done: `${name} is now the GM.`,
  }),
  remove: (name) => ({
    question: {
      title: `Remove ${name}?`,
      message: `${name} leaves the game. They can come back with the invite code.`,
      confirmLabel: "Remove",
    },
    apply: removeMember,
    done: `${name} was removed.`,
  }),
  ban: (name) => ({
    question: {
      title: `Remove and block ${name}?`,
      message: `${name} leaves the game and cannot join again until you unblock them here.`,
      confirmLabel: "Remove and block",
    },
    apply: banMember,
    done: `${name} was removed and blocked.`,
  }),
};

const departure = (name: string) => ({
  title: "Leave this game?",
  message: `You leave ${name}. You can come back with the invite code, unless the GM blocks you.`,
  confirmLabel: "Leave the game",
});

const deletion = (name: string) => ({
  title: "Delete this game?",
  message: `${name} is deleted for everyone. This cannot be undone. To leave it instead, make a player GM first.`,
  confirmLabel: "Delete the game",
});
