import type { CampaignSummary } from "@epiquest/schemas";
import { useRouter } from "expo-router";
import { errorMessage } from "../../../shared/api";
import {
  Alert,
  Body,
  Button,
  Card,
  LoadError,
  Screen,
  SectionTitle,
  Title,
} from "../../../shared/components";
import { useFresh } from "../../../shared/use-fresh";
import { RequireAccount } from "../../account";
import { listGames } from "../api";
import { JoinWithCode } from "../components/JoinWithCode";

/** My games, and the ways to get one: an invitation, or creating it. */
export default function GamesScreen(): React.JSX.Element {
  return (
    <Screen>
      <Title>Games</Title>
      {/* Also without an account: an invitation shows the game before signing in. */}
      <JoinWithCode />
      <RequireAccount reason="Sign in to find your games, the same as on the website.">
        {(account) => <MyGames key={account.id} />}
      </RequireAccount>
    </Screen>
  );
}

function MyGames(): React.JSX.Element {
  const router = useRouter();
  const { data: games, error, refresh } = useFresh(listGames);
  return (
    <>
      <SectionTitle>My games</SectionTitle>
      {error ? <LoadError message={errorMessage(error)} onRetry={refresh} /> : null}
      {!games && !error ? <Alert title="Loading your games…" /> : null}
      {games?.length === 0 ? (
        <Body>You are not in any game yet. Ask your GM for a code, or create your own game.</Body>
      ) : null}
      {games?.map((game) => (
        <GameCard key={game.id} game={game} />
      ))}
      <Button label="Create a game" variant="secondary" onPress={() => router.push("/games/new")} />
    </>
  );
}

function GameCard({ game }: { game: CampaignSummary }): React.JSX.Element {
  const router = useRouter();
  const role = game.myRole === "gm" ? "You are the GM" : `GM: ${game.gmName}`;
  return (
    <Card>
      <SectionTitle>{game.name}</SectionTitle>
      {game.description ? <Body numberOfLines={3}>{game.description}</Body> : null}
      <Body tone="muted">{`${role} · ${game.playerCount} of ${game.maxPlayers} players`}</Body>
      <Button
        label="Open the lobby"
        accessibilityLabel={`Open the lobby of ${game.name}`}
        onPress={() => router.push({ pathname: "/games/[id]", params: { id: game.id } })}
      />
    </Card>
  );
}
