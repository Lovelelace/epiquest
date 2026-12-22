import { formatInviteCode, type InvitationPreview, type InvitationStatus } from "@epiquest/schemas";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ApiError, errorMessage } from "../../../shared/api";
import {
  Alert,
  Body,
  Button,
  Card,
  Facts,
  LoadError,
  Screen,
  Title,
} from "../../../shared/components";
import { useFresh } from "../../../shared/use-fresh";
import { RequireAccount, useAccount } from "../../account";
import { joinGame, previewInvitation } from "../api";
import { JoinWithCode } from "../components/JoinWithCode";
import { inviteCodeFrom } from "../invitation";

/** An invitation: the game first, also without an account, then joining it. */
export default function InvitationScreen(): React.JSX.Element {
  const { code: text } = useLocalSearchParams<{ code: string }>();
  const { state } = useAccount();
  const code = inviteCodeFrom(text);
  return (
    <Screen hasHeader>
      {code === null ? <NotFound /> : null}
      {/* What the invitation says depends on who opens it: read again after signing in. */}
      {code !== null && state.status !== "loading" ? (
        <Invitation key={state.status} code={code} />
      ) : null}
    </Screen>
  );
}

function Invitation({ code }: { code: string }): React.JSX.Element {
  const router = useRouter();
  const {
    data: preview,
    error,
    refresh,
  } = useFresh(useCallback(() => previewInvitation(code), [code]));
  const [failure, setFailure] = useState<unknown>(null);
  const [isJoining, setIsJoining] = useState(false);
  const lobbyId = preview?.status === "member" ? preview.campaignId : null;

  useEffect(() => {
    if (lobbyId) router.replace({ pathname: "/games/[id]", params: { id: lobbyId } });
  }, [lobbyId, router]);

  async function join() {
    setFailure(null);
    setIsJoining(true);
    try {
      const { id } = await joinGame(code);
      router.replace({ pathname: "/games/[id]", params: { id } });
    } catch (reason) {
      setFailure(reason);
      setIsJoining(false);
      // Full or blocked since it was opened: the invitation says so itself.
      refresh();
    }
  }

  const problem = error ?? failure;
  if (problem instanceof ApiError && problem.code === "INVITE_NOT_FOUND")
    return <NotFound code={code} />;
  if (problem instanceof ApiError && problem.code === "TOO_MANY_ATTEMPTS")
    return (
      <Alert tone="error" title="Too many attempts.">
        {`Try again in ${minutesToWait(problem)} minutes.`}
      </Alert>
    );
  if (!preview)
    return error ? (
      <LoadError message={errorMessage(error)} onRetry={refresh} />
    ) : (
      <Alert title="Opening the invitation…" />
    );
  if (lobbyId) return <Alert title="You are in this game: opening its lobby…" />;

  return (
    <>
      <Title>{preview.name}</Title>
      <Card>
        <Facts
          facts={[
            { label: "Code", value: formatInviteCode(code) },
            { label: "GM", value: preview.gmName },
            { label: "Players", value: seats(preview) },
          ]}
        />
      </Card>
      {preview.status === "open" ? (
        <RequireAccount reason="Sign in or create an account to join. You come back here afterwards.">
          {(account) => (
            <>
              {failure ? <Alert tone="error" title={errorMessage(failure)} /> : null}
              <Body>{`You join as ${account.displayName}.`}</Body>
              <Button
                label={isJoining ? "Joining…" : "Join the game"}
                busy={isJoining}
                onPress={() => void join()}
              />
            </>
          )}
        </RequireAccount>
      ) : (
        <Closed status={preview.status} />
      )}
    </>
  );
}

function Closed({ status }: { status: InvitationStatus }): React.JSX.Element {
  return status === "banned" ? (
    <Alert tone="error" title="The GM removed you from this game.">
      You cannot join it again unless the GM unblocks you.
    </Alert>
  ) : (
    <Alert title="This game is full.">
      Ask the GM to raise the player limit, then open the invitation again.
    </Alert>
  );
}

function NotFound({ code }: { code?: string }): React.JSX.Element {
  return (
    <>
      <Alert tone="error" title="Invitation not found">
        {`${code ? `The code ${formatInviteCode(code)}` : "This code"} does not match any game. It may have a typo, or the GM may have changed it or closed invitations.`}
      </Alert>
      <JoinWithCode label="Try another code or link" />
    </>
  );
}

function seats({ playerCount, maxPlayers, status }: InvitationPreview): string {
  const free = maxPlayers - playerCount;
  const left = status === "open" ? ` (${free} ${free === 1 ? "seat" : "seats"} left)` : "";
  return `${playerCount} of ${maxPlayers}${left}`;
}

function minutesToWait({ details }: ApiError): number {
  const seconds = (details as { retryAfterSeconds?: unknown } | undefined)?.retryAfterSeconds;
  return Math.max(1, Math.ceil((typeof seconds === "number" ? seconds : 900) / 60));
}
