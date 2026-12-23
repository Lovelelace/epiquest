import { describeCharacter } from "@epiquest/character-guide";
import type { CharacterSummary } from "@epiquest/schemas";
import { useRouter } from "expo-router";
import { errorMessage } from "../../../shared/api";
import {
  Alert,
  Body,
  Button,
  Card,
  Disclosure,
  LoadError,
  RadioList,
  SectionTitle,
} from "../../../shared/components";
import { useFresh } from "../../../shared/use-fresh";
import { listMyCharacters } from "../../characters";

const NONE = "none";

/** The player's own character for this game: one of theirs, or none yet. Saved at once. */
export function ChooseCharacter({
  chosen,
  isBusy,
  onChoose,
}: {
  chosen: CharacterSummary | null;
  isBusy: boolean;
  onChoose: (characterId: string | null, done: string) => void;
}): React.JSX.Element {
  const router = useRouter();
  // Read again when the lobby comes back: a character may have been created meanwhile.
  const { data: characters, error, refresh } = useFresh(listMyCharacters);

  function choose(value: string) {
    if (isBusy || value === (chosen?.id ?? NONE)) return;
    const character = characters?.find(({ id }) => id === value);
    if (character) onChoose(character.id, `You play ${character.name} in this game.`);
    else onChoose(null, "You bring no character for now.");
  }

  return (
    <Card>
      <SectionTitle>Your character</SectionTitle>
      <Body>
        {chosen
          ? `You play ${chosen.name}, ${describeCharacter(chosen)}.`
          : "Choose who you play. The GM then puts your character on the map, and its token is yours."}
      </Body>
      {error ? <LoadError message={errorMessage(error)} onRetry={refresh} /> : null}
      {!characters && !error ? <Alert title="Loading your characters…" /> : null}
      {characters && characters.length > 0 ? (
        <Disclosure label={chosen ? "Change character" : "Choose a character"}>
          <RadioList
            legend="Character"
            options={[
              { value: NONE, label: "No character yet" },
              ...characters.map((character) => ({
                value: character.id,
                label: character.name,
                description: describeCharacter(character),
              })),
            ]}
            value={chosen?.id ?? NONE}
            onChange={choose}
          />
        </Disclosure>
      ) : null}
      {characters?.length === 0 ? (
        <Button
          label="Create a character"
          variant="secondary"
          onPress={() => router.dismissTo("/characters")}
        />
      ) : null}
    </Card>
  );
}
