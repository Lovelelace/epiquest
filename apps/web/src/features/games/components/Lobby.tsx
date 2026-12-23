"use client";

import type { Campaign, CampaignMember } from "@epiquest/schemas";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { signInThenBack, useAccount } from "@/features/account";
import { describeCharacter } from "@/features/characters";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  ButtonLink,
  Card,
  ConfirmDialog,
  PageHeader,
  SectionTitle,
  TavernPage,
} from "@/shared/components";
import { ApiError } from "@/shared/lib/http";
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
} from "../api";
import { gamesPaths } from "../paths";
import { useLobbyUpdates } from "../use-lobby-updates";
import { ChooseCharacter } from "./ChooseCharacter";
import { InvitePanel } from "./InvitePanel";
import { SettingsForm, SettingsSummary } from "./SettingsForm";

type Loaded =
  | { status: "loading" }
  | { status: "ready"; game: Campaign }
  /** Not a member, or never was: the API answers the same (CAMPAIGN_NOT_FOUND). */
  | { status: "gone"; wasMember: boolean }
  | { status: "signed-out" }
  | { status: "failed" };

/** An action that waits for the confirmation dialog. */
type Pending =
  { kind: "remove" | "ban" | "make-gm"; member: CampaignMember } | { kind: "leave" | "delete" };

const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : "Something went wrong. Please try again.";

/** A game's lobby: members, settings and invitation; GM actions for the GM. */
export function Lobby({ campaignId }: { campaignId: string }): React.JSX.Element {
  const router = useRouter();
  const { state: account } = useAccount();
  const selfId = account.status === "signed-in" ? account.account.id : null;
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });
  const [pending, setPending] = useState<Pending | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [actionError, setActionError] = useState<string>();
  const [notice, setNotice] = useState<string>();

  const load = useCallback(() => {
    getGame(campaignId)
      .then((game) => setLoaded({ status: "ready", game }))
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) setLoaded({ status: "signed-out" });
        else if (error instanceof ApiError && error.code === "CAMPAIGN_NOT_FOUND")
          setLoaded((current) => ({ status: "gone", wasMember: current.status === "ready" }));
        else setLoaded((current) => (current.status === "ready" ? current : { status: "failed" }));
      });
  }, [campaignId]);

  useEffect(load, [load]);
  useLobbyUpdates(campaignId, load);

  if (loaded.status === "loading")
    return (
      <TavernPage>
        <p role="status" className="text-parchment-400">
          Loading the game…
        </p>
      </TavernPage>
    );
  if (loaded.status !== "ready")
    return <LobbyUnavailable loaded={loaded} campaignId={campaignId} />;

  const { game } = loaded;
  const isGm = game.myRole === "gm";
  const players = game.members.filter((member) => member.role === "player");

  /** Runs an action; the lobby then reads the game again (other lobbies hear of it live). */
  async function run(action: () => Promise<unknown>, done?: string) {
    setIsBusy(true);
    setActionError(undefined);
    try {
      await action();
      setPending(null);
      if (done) setNotice(done);
      load();
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setIsBusy(false);
    }
  }

  async function confirm() {
    if (!pending) return;
    switch (pending.kind) {
      case "remove":
        return run(
          () => removeMember(game.id, pending.member.userId),
          `${pending.member.displayName} was removed.`,
        );
      case "ban":
        return run(
          () => banMember(game.id, pending.member.userId),
          `${pending.member.displayName} was removed and blocked.`,
        );
      case "make-gm":
        return run(
          () => transferGm(game.id, pending.member.userId),
          `${pending.member.displayName} is now the GM.`,
        );
      case "leave":
        setIsBusy(true);
        try {
          if (selfId === null) return;
          await removeMember(game.id, selfId);
          router.push(gamesPaths.list);
        } catch (error) {
          setActionError(errorMessage(error));
          setIsBusy(false);
        }
        return;
      case "delete":
        setIsBusy(true);
        try {
          await deleteGame(game.id);
          router.push(gamesPaths.list);
        } catch (error) {
          setActionError(errorMessage(error));
          setIsBusy(false);
        }
        return;
    }
  }

  return (
    <TavernPage width="wide">
      <PageHeader
        back={{ href: gamesPaths.list, label: "My games" }}
        title={game.name}
        badge={<Badge tone={isGm ? "gm" : "player"}>{isGm ? "Game master" : "Player"}</Badge>}
      >
        {game.description || null}
      </PageHeader>

      <div className="mt-6 flex flex-wrap gap-3">
        {isGm ? (
          <>
            <ButtonLink href={gamesPaths.gmTable(game.id)}>Open the table (GM view)</ButtonLink>
            <ButtonLink href={gamesPaths.playerTable(game.id)} variant="secondary">
              Open the player view
            </ButtonLink>
          </>
        ) : (
          <ButtonLink href={gamesPaths.playerTable(game.id)}>Join the table</ButtonLink>
        )}
      </div>

      <p role="status" className="mt-4 min-h-6 text-success-300">
        {notice}
      </p>

      <div className="mt-4 flex flex-wrap items-start gap-7">
        <div className="grid min-w-0 flex-[999_1_32rem] gap-8">
          <section aria-labelledby="players-title">
            <div className="flex items-baseline justify-between gap-3">
              <SectionTitle id="players-title">Players</SectionTitle>
              <span className="text-sm text-parchment-400">
                {players.length} / {game.maxPlayers} players
              </span>
            </div>
            <ul className="mt-3 divide-y divide-tavern-700 rounded-xl border border-tavern-600 bg-linear-to-b from-tavern-750 to-tavern-850">
              {game.members.map((member) => (
                <MemberRow
                  key={member.userId}
                  member={member}
                  game={game}
                  isYou={member.userId === selfId}
                  onAsk={(kind) => {
                    setActionError(undefined);
                    setPending({ kind, member });
                  }}
                />
              ))}
            </ul>
          </section>

          {isGm && game.bans ? (
            <section aria-labelledby="blocked-title">
              <SectionTitle id="blocked-title">Blocked players</SectionTitle>
              <p className="mt-1 text-sm text-parchment-400">
                Only you see this list. A blocked player cannot join with the code.
              </p>
              {game.bans.length === 0 ? (
                <p className="mt-3 text-parchment-300">Nobody is blocked.</p>
              ) : (
                <ul className="mt-3 divide-y divide-tavern-700 rounded-xl border border-tavern-600 bg-tavern-900">
                  {game.bans.map((ban) => (
                    <li key={ban.userId} className="flex flex-wrap items-center gap-3 px-4 py-3">
                      <div className="flex-1">
                        <p className="font-semibold text-parchment-50">{ban.displayName}</p>
                        <p className="text-sm text-parchment-400">
                          Blocked on {shortDate(ban.bannedAt)}
                        </p>
                      </div>
                      <Button
                        variant="quiet"
                        size="sm"
                        disabled={isBusy}
                        onClick={() =>
                          void run(
                            () => unbanMember(game.id, ban.userId),
                            `${ban.displayName} was unblocked.`,
                          )
                        }

                        aria-label={`Unblock ${ban.displayName}`}
                      >
                        Unblock
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}

          <section aria-labelledby="settings-title">
            <SectionTitle id="settings-title">Settings</SectionTitle>
            {isGm ? (
              <SettingsForm
                key={settingsKey(game)}
                game={game}
                playerCount={players.length}
                onSaved={load}
              />
            ) : (
              <SettingsSummary game={game} />
            )}
          </section>
        </div>

        <aside className="grid min-w-0 flex-[1_1_20rem] gap-5">
          {isGm ? null : (
            <ChooseCharacter
              chosen={game.members.find((member) => member.userId === selfId)?.character ?? null}
              isBusy={isBusy}
              onChoose={(characterId, done) =>
                void run(() => chooseCharacter(game.id, characterId), done)
              }
            />
          )}
          <InvitePanel
            game={game}
            isBusy={isBusy}
            onNewCode={() => void run(() => newInviteCode(game.id), "New invite code drawn.")}
            onClose={() => void run(() => closeInvitations(game.id), "Invitations are closed.")}
          />
          {isGm ? (
            <Card tone="danger">
              <h2 className="font-display text-lg font-bold text-danger-300">Delete the game</h2>
              <p className="mt-2 text-sm text-parchment-300">
                Removes the game for everyone. To leave it instead, make a player GM first.
              </p>
              <Button
                variant="danger"
                size="sm"
                className="mt-3"
                onClick={() => setPending({ kind: "delete" })}
              >
                Delete the game
              </Button>
            </Card>
          ) : (
            <Card tone="sunken">
              <h2 className="font-display text-lg font-bold text-parchment-50">Leave the game</h2>
              <p className="mt-2 text-sm text-parchment-300">
                You can come back later with the code, if the GM has not blocked you.
              </p>
              <Button
                variant="danger-quiet"
                size="sm"
                className="mt-3"
                onClick={() => setPending({ kind: "leave" })}
              >
                Leave the game
              </Button>
            </Card>
          )}
        </aside>
      </div>

      <ConfirmDialog
        open={pending !== null}
        {...(pending
          ? confirmation(pending, game)
          : { title: "", confirmLabel: "", children: null })}
        isBusy={isBusy}
        error={actionError}
        onConfirm={() => void confirm()}
        onCancel={() => setPending(null)}
      />
      {actionError && pending === null ? <Alert tone="error" title={actionError} /> : null}
    </TavernPage>
  );
}

function MemberRow({
  member,
  game,
  isYou,
  onAsk,
}: {
  member: CampaignMember;
  game: Campaign;
  isYou: boolean;
  onAsk: (kind: "remove" | "ban" | "make-gm") => void;
}): React.JSX.Element {
  const isMemberGm = member.role === "gm";
  const canManage = game.myRole === "gm" && !isMemberGm;
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <Avatar name={member.displayName} tone={isMemberGm ? "gm" : "player"} />
      <div className="flex-1">
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-parchment-50">{member.displayName}</span>
          {isMemberGm ? <Badge tone="gm">GM</Badge> : null}
          {isYou ? <span className="text-sm text-parchment-400">(you)</span> : null}
        </p>
        <p className="text-sm text-parchment-400">
          {isMemberGm ? "Game master" : `Joined on ${shortDate(member.joinedAt)}`}
        </p>
        {isMemberGm ? null : member.character === null ? (
          <p className="text-sm text-parchment-400">No character chosen yet</p>
        ) : (
          <p className="text-sm text-parchment-200">
            Plays{" "}
            <Link href={gamesPaths.memberSheet(game.id, member.userId)}>
              {member.character.name}
            </Link>
            , {describeCharacter(member.character)}
          </p>
        )}
      </div>
      {canManage ? (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="quiet"
            size="sm"
            onClick={() => onAsk("make-gm")}
            aria-label={`Make GM ${member.displayName}`}
          >
            Make GM
          </Button>
          <Button
            variant="quiet"
            size="sm"
            onClick={() => onAsk("remove")}
            aria-label={`Remove ${member.displayName}`}
          >
            Remove
          </Button>
          <Button
            variant="danger-quiet"
            size="sm"
            onClick={() => onAsk("ban")}
            aria-label={`Remove and block ${member.displayName}`}
          >
            Remove and block
          </Button>
        </div>
      ) : null}
    </li>
  );
}

function confirmation(pending: Pending, game: Campaign) {
  switch (pending.kind) {
    case "remove":
      return {
        title: `Remove ${pending.member.displayName}?`,
        confirmLabel: "Remove",
        children: `${pending.member.displayName} leaves the game. They can come back with the invite code.`,
      };
    case "ban":
      return {
        title: `Remove and block ${pending.member.displayName}?`,
        confirmLabel: "Remove and block",
        children: `${pending.member.displayName} leaves the game and cannot join again with the code, until you unblock them in the lobby.`,
      };
    case "make-gm":
      return {
        title: `Make ${pending.member.displayName} the GM?`,
        confirmLabel: "Make GM",
        tone: "primary" as const,
        children: `${pending.member.displayName} runs the game from now on; you become a player.`,
      };
    case "leave":
      return {
        title: "Leave this game?",
        confirmLabel: "Leave the game",
        children: `You leave ${game.name}. You can come back with the invite code, if the GM has not blocked you.`,
      };
    case "delete":
      return {
        title: "Delete this game?",
        confirmLabel: "Delete the game",
        children: `${game.name} is deleted for everyone, with its members and invitations. This cannot be undone.`,
      };
  }
}

/** The settings form starts again from the saved values when they change on the server. */
const settingsKey = (game: Campaign) =>
  [game.name, game.description, game.maxPlayers, game.playersMoveTokens].join("|");

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

function LobbyUnavailable({
  loaded,
  campaignId,
}: {
  loaded: Exclude<Loaded, { status: "loading" } | { status: "ready" }>;
  campaignId: string;
}): React.JSX.Element {
  return (
    <TavernPage width="narrow">
      {loaded.status === "signed-out" ? (
        <Card>
          <SectionTitle>Sign in to open this game</SectionTitle>
          <div className="mt-4">
            <ButtonLink href={signInThenBack(gamesPaths.lobby(campaignId))}>Sign in</ButtonLink>
          </div>
        </Card>
      ) : null}
      {loaded.status === "gone" ? (
        <Alert
          tone={loaded.wasMember ? "info" : "error"}
          title={
            loaded.wasMember
              ? "You are no longer in this game."
              : "This game does not exist, or you are not in it."
          }
        >
          {loaded.wasMember ? "The GM removed you, or deleted the game." : null}
        </Alert>
      ) : null}
      {loaded.status === "failed" ? (
        <Alert tone="error" title="The game could not be loaded.">
          Check your connection, then reload the page.
        </Alert>
      ) : null}
      <p className="mt-6">
        <ButtonLink href={gamesPaths.list} variant="secondary">
          Back to my games
        </ButtonLink>
      </p>
    </TavernPage>
  );
}
