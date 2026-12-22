import { useRouter } from "expo-router";
import { Body, Screen } from "../../../shared/components";
import { RequireAccount } from "../../account";
import { createGame } from "../api";
import { SettingsForm } from "../components/SettingsForm";

/** Creating a game: whoever creates it is its GM, and lands in its lobby. */
export default function NewGameScreen(): React.JSX.Element {
  const router = useRouter();
  return (
    <Screen hasHeader>
      <RequireAccount reason="Sign in to create a game.">
        {() => (
          <>
            <Body>You will be the GM of this game, then invite your players from its lobby.</Body>
            <SettingsForm
              submitLabel="Create the game"
              onSubmit={async (settings) => {
                const { id } = await createGame(settings);
                router.replace({ pathname: "/games/[id]", params: { id } });
              }}
            />
          </>
        )}
      </RequireAccount>
    </Screen>
  );
}
