"use client";

import type { CampaignSummary } from "@epiquest/schemas";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAccount } from "@/features/account";
import { DEMO_CAMPAIGN_ID } from "@/features/table";
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  cardClasses,
  PageHeader,
  SectionTitle,
  TavernPage,
} from "@/shared/components";
import { listGames } from "../api";
import { gamesPaths, signInThenBack, signUpThenBack } from "../paths";
import { JoinWithCodeForm } from "./JoinWithCodeForm";

type Games =
  { status: "loading" } | { status: "failed" } | { status: "ready"; games: CampaignSummary[] };

/** "Games": the account's games, creating one, joining one with a code, and the demo. */
export function GamesHome(): React.JSX.Element {
  const { state } = useAccount();
  return (
    <TavernPage>
      <PageHeader eyebrow="Your adventures" title="Games" />
      {state.status === "signed-in" ? <MyGames /> : null}
      {state.status === "signed-out" ? (
        <Card className="mt-6">
          <SectionTitle>Sign in to see your games</SectionTitle>
          <p className="mt-2 text-parchment-300">
            Your games, creating a game and joining one with a code need an account.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <ButtonLink href={signInThenBack(gamesPaths.list)}>Sign in</ButtonLink>
            <Link href={signUpThenBack(gamesPaths.list)}>Create an account</Link>
          </div>
        </Card>
      ) : null}
      <DemoGame />
    </TavernPage>
  );
}

function MyGames(): React.JSX.Element {
  const [games, setGames] = useState<Games>({ status: "loading" });

  const load = useCallback(() => {
    setGames({ status: "loading" });
    listGames()
      .then((list) => setGames({ status: "ready", games: list }))
      .catch(() => setGames({ status: "failed" }));
  }, []);
  useEffect(load, [load]);

  return (
    <>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
        <ButtonLink href={gamesPaths.create}>Create a game</ButtonLink>
        <JoinWithCodeForm />
      </div>
      <section aria-labelledby="my-games" className="mt-10">
        <SectionTitle id="my-games">My games</SectionTitle>
        {games.status === "loading" ? (
          <p role="status" className="mt-4 text-parchment-400">
            Loading your games…
          </p>
        ) : null}
        {games.status === "failed" ? (
          <div className="mt-4 grid justify-items-start gap-3">
            <Alert tone="error" title="Your games could not be loaded.">
              Check your connection, then try again.
            </Alert>
            <Button variant="quiet" size="sm" onClick={load}>
              Try again
            </Button>
          </div>
        ) : null}
        {games.status === "ready" && games.games.length === 0 ? (
          <p className="mt-4 text-parchment-300">
            You have no game yet. Create one, or join one with the code your GM gave you.
          </p>
        ) : null}
        {games.status === "ready" && games.games.length > 0 ? (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {games.games.map((game) => (
              <GameCard key={game.id} game={game} />
            ))}
          </ul>
        ) : null}
      </section>
    </>
  );
}

function GameCard({ game }: { game: CampaignSummary }): React.JSX.Element {
  const isGm = game.myRole === "gm";
  return (
    <li className={`${cardClasses()} flex flex-col`}>
      <div>
        <Badge tone={isGm ? "gm" : "player"}>{isGm ? "Game master" : "Player"}</Badge>
      </div>
      <h3 className="mt-3 font-display text-xl font-bold text-parchment-50">{game.name}</h3>
      {game.description ? (
        <p className="mt-2 line-clamp-3 text-parchment-300">{game.description}</p>
      ) : null}
      <p className="mt-3 text-sm text-parchment-400">
        GM {game.gmName} · {game.playerCount} / {game.maxPlayers} players
      </p>
      <div className="mt-auto flex flex-wrap items-center gap-3 pt-4">
        <ButtonLink
          href={gamesPaths.lobby(game.id)}
          size="sm"
          aria-label={`Open the lobby of ${game.name}`}
        >
          Open the lobby
        </ButtonLink>
        <Link
          href={isGm ? gamesPaths.gmTable(game.id) : gamesPaths.playerTable(game.id)}
          aria-label={`${isGm ? "Open the table" : "Join the table"} of ${game.name}`}
        >
          {isGm ? "Open the table" : "Join the table"}
        </Link>
      </div>
    </li>
  );
}

function DemoGame(): React.JSX.Element {
  return (
    <section aria-labelledby="demo-game" className="mt-12">
      <SectionTitle id="demo-game">Demo game</SectionTitle>
      <Card tone="dashed" className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-semibold text-parchment-50">Demo campaign</p>
          <p className="mt-1 text-parchment-300">Try the GM and player views with demo players.</p>
        </div>
        <div className="flex flex-wrap gap-4">
          <Link href={gamesPaths.gmTable(DEMO_CAMPAIGN_ID)}>Open the table (GM view)</Link>
          <Link href={gamesPaths.playerTable(DEMO_CAMPAIGN_ID)}>Open the player view</Link>
        </div>
      </Card>
    </section>
  );
}
