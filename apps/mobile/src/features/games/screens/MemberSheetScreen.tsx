import { useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { Alert, LoadError, Screen } from "../../../shared/components";
import { useLoaded } from "../../../shared/use-loaded";
import { RequireAccount } from "../../account";
import { SheetView } from "../../characters";
import { getMemberCharacter } from "../api";

/** The character a member brings to the game, to read, for every member of the game. */
export default function MemberSheetScreen(): React.JSX.Element {
  const { id, userId } = useLocalSearchParams<{ id: string; userId: string }>();
  return (
    <Screen hasHeader>
      <RequireAccount reason="Sign in to read this sheet.">
        {() => <MemberSheet gameId={id} userId={userId} />}
      </RequireAccount>
    </Screen>
  );
}

function MemberSheet({ gameId, userId }: { gameId: string; userId: string }): React.JSX.Element {
  const load = useCallback(() => getMemberCharacter(gameId, userId), [gameId, userId]);
  const { data: character, error, retry } = useLoaded(`${gameId} ${userId}`, load);
  if (character) return <SheetView character={character} />;
  if (error) return <LoadError message={error} onRetry={retry} />;
  return <Alert title="Loading the sheet…" />;
}
