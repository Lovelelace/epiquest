"use client";

import { formatInviteCode, normalizeInviteCode, type InvitationPreview } from "@epiquest/schemas";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { signInThenBack, signUpThenBack, useAccount } from "@/features/account";
import { Alert, Button, ButtonLink, Card, TavernPage } from "@/shared/components";
import { ApiError } from "@/shared/lib/http";
import { joinGame, previewInvitation } from "../api";
import { gamesPaths } from "../paths";
import { JoinWithCodeForm } from "./JoinWithCodeForm";

/** The code from the address; a broken escape (`K7QM%2`) is left as is and shows not-found. */
function decodeCode(rawCode: string): string {
  try {
    return decodeURIComponent(rawCode);
  } catch {
    return rawCode;
  }
}

type View =
  | { status: "loading" }
  | { status: "ready"; preview: InvitationPreview }
  | { status: "not-found" }
  | { status: "too-many"; retryAfterSeconds: number }
  | { status: "failed" };

/** Minutes to wait, from the API's `details.retryAfterSeconds`. */
function retryAfter(error: ApiError): number {
  const details = error.details as { retryAfterSeconds?: unknown } | undefined;
  return typeof details?.retryAfterSeconds === "number" ? details.retryAfterSeconds : 900;
}

function viewOfError(error: unknown): View {
  if (error instanceof ApiError && error.code === "INVITE_NOT_FOUND")
    return { status: "not-found" };
  if (error instanceof ApiError && error.code === "TOO_MANY_ATTEMPTS")
    return { status: "too-many", retryAfterSeconds: retryAfter(error) };
  return { status: "failed" };
}

/**
 * An invitation link (`/join/K7QM2XTA`): the game, then joining it. A member goes straight to the
 * lobby; a visitor signs in first and comes back here.
 */
export function JoinInvitation({ code: rawCode }: { code: string }): React.JSX.Element {
  const router = useRouter();
  const { state } = useAccount();
  const code = normalizeInviteCode(decodeCode(rawCode));
  const [view, setView] = useState<View>({ status: "loading" });
  const [joinError, setJoinError] = useState<string>();
  const [isJoining, setIsJoining] = useState(false);

  useEffect(() => {
    if (state.status === "loading") return;
    if (code === null) {
      setView({ status: "not-found" });
      return;
    }
    let isActive = true;
    previewInvitation(code)
      .then((preview) => {
        if (!isActive) return;
        if (preview.status === "member" && preview.campaignId)
          router.replace(gamesPaths.lobby(preview.campaignId));
        else setView({ status: "ready", preview });
      })
      .catch((error: unknown) => isActive && setView(viewOfError(error)));
    return () => {
      isActive = false;
    };
  }, [code, state.status, router]);

  async function join() {
    if (code === null) return;
    setIsJoining(true);
    setJoinError(undefined);
    try {
      const game = await joinGame(code);
      router.push(gamesPaths.lobby(game.id));
    } catch (error) {
      if (error instanceof ApiError && error.code === "CAMPAIGN_FULL" && view.status === "ready")
        setView({ status: "ready", preview: { ...view.preview, status: "full" } });
      else if (
        error instanceof ApiError &&
        error.code === "BANNED_FROM_CAMPAIGN" &&
        view.status === "ready"
      )
        setView({ status: "ready", preview: { ...view.preview, status: "banned" } });
      else if (
        error instanceof ApiError &&
        (error.code === "INVITE_NOT_FOUND" || error.code === "TOO_MANY_ATTEMPTS")
      )
        setView(viewOfError(error));
      else setJoinError(error instanceof ApiError ? error.message : "Could not join the game.");
      setIsJoining(false);
    }
  }

  const here = gamesPaths.join(code ?? rawCode);
  const shownCode = code ? formatInviteCode(code) : decodeCode(rawCode);

  return (
    <TavernPage width="narrow">
      {view.status === "loading" ? (
        <p role="status" className="text-parchment-400">
          Opening the invitation…
        </p>
      ) : null}

      {view.status === "ready" ? (
        <>
          <p className="text-xs font-bold tracking-[0.16em] text-ember-400 uppercase">
            Invitation · {shownCode}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold text-parchment-50">
            {view.preview.name}
          </h1>
          <dl className="mt-5 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2">
            <dt className="font-semibold text-parchment-200">GM</dt>
            <dd>{view.preview.gmName}</dd>
            <dt className="font-semibold text-parchment-200">Players</dt>
            <dd>
              {view.preview.playerCount} / {view.preview.maxPlayers}
              {view.preview.status === "open"
                ? ` — ${view.preview.maxPlayers - view.preview.playerCount} ${view.preview.maxPlayers - view.preview.playerCount === 1 ? "seat" : "seats"} left`
                : ""}
            </dd>
          </dl>
          <div className="mt-7">
            {view.preview.status === "open" && state.status === "signed-in" ? (
              <>
                {joinError ? <Alert tone="error" title={joinError} /> : null}
                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <Button onClick={() => void join()} disabled={isJoining}>
                    {isJoining ? "Joining…" : "Join the game"}
                  </Button>
                  <Link href={gamesPaths.list}>Not now</Link>
                </div>
                <p className="mt-4 text-sm text-parchment-400">
                  You join as {state.account.displayName}. Then you land in the game&apos;s lobby.
                </p>
              </>
            ) : null}
            {view.preview.status === "open" && state.status === "signed-out" ? (
              <>
                <p className="text-parchment-300">
                  Sign in or create an account to join. You come back here afterwards.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <ButtonLink href={signInThenBack(here)}>Sign in to join</ButtonLink>
                  <Link href={signUpThenBack(here)}>Create an account</Link>
                </div>
              </>
            ) : null}
            {view.preview.status === "full" ? (
              <Alert title="This game is full.">
                Ask the GM to raise the player limit, then open the link again.
              </Alert>
            ) : null}
            {view.preview.status === "banned" ? (
              <Alert tone="error" title="The GM removed you from this game.">
                You cannot join it again unless the GM unblocks you.
              </Alert>
            ) : null}
            {view.preview.status !== "open" ? (
              <p className="mt-5">
                <Link href={gamesPaths.list}>Back to my games</Link>
              </p>
            ) : null}
          </div>
        </>
      ) : null}

      {view.status === "not-found" || view.status === "too-many" || view.status === "failed" ? (
        <Card>
          <h1 className="font-display text-3xl font-bold text-parchment-50">
            {view.status === "failed"
              ? "The invitation could not be opened"
              : "Invitation not found"}
          </h1>
          <div className="mt-4">
            {view.status === "not-found" ? (
              <p className="text-parchment-300">
                The code {shownCode} does not match any game. It may have a typo, or the GM may have
                changed it or closed invitations.
              </p>
            ) : null}
            {view.status === "too-many" ? (
              <Alert tone="error" title="Too many attempts.">
                Try again in {Math.max(1, Math.ceil(view.retryAfterSeconds / 60))} minutes.
              </Alert>
            ) : null}
            {view.status === "failed" ? (
              <p className="text-parchment-300">Check your connection, then reload the page.</p>
            ) : null}
          </div>
          {view.status === "not-found" && state.status === "signed-in" ? (
            <div className="mt-5">
              <JoinWithCodeForm label="Try another code" submitLabel="Look it up" />
            </div>
          ) : null}
          <p className="mt-5">
            <Link href={gamesPaths.list}>Back to my games</Link>
          </p>
        </Card>
      ) : null}
    </TavernPage>
  );
}
