import { classGuide, CREATION_STEPS, describeCharacter } from "@epiquest/character-guide";
import type { CharacterDraft, CharacterSummary } from "@epiquest/schemas";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ApiError, errorMessage } from "../../../shared/api";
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
import { RequireAccount, useAccount } from "../../account";
import { createDraft, getDraft, listMyCharacters } from "../api";
import { forgetDraftId, readDraftId, storeDraftId } from "../draft-storage";

/** My characters, and creating one, also without an account. */
export default function CharactersScreen(): React.JSX.Element {
  const router = useRouter();
  const { state } = useAccount();
  // A draft started by an account is its own: whether it can be read depends on who is signed in.
  const session = state.status === "signed-in" ? state.account.id : state.status;
  const [draft, setDraft] = useState<CharacterDraft | null>(null);
  const [failure, setFailure] = useState("");
  const [isStarting, setIsStarting] = useState(false);

  // Read again each time the tab comes back: the draft has moved on, or is finished.
  useFocusEffect(
    useCallback(() => {
      let isCurrent = true;
      const find = async () => {
        if (session === "loading") return;
        const id = await readDraftId();
        try {
          const found = id ? await getDraft(id) : null;
          if (isCurrent) setDraft(found);
        } catch (error) {
          const isGone = error instanceof ApiError && error.status === 404;
          // Without an account, it may only be waiting for its owner to sign in again.
          if (isGone && session !== "signed-out") await forgetDraftId();
          if (!isGone && isCurrent) setFailure(errorMessage(error));
          if (isCurrent) setDraft(null);
        }
      };
      setFailure("");
      void find();
      return () => {
        isCurrent = false;
      };
    }, [session]),
  );

  async function start() {
    setFailure("");
    setIsStarting(true);
    try {
      const { id } = await createDraft();
      await storeDraftId(id);
      router.push({ pathname: "/character-draft/[id]", params: { id } });
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setIsStarting(false);
    }
  }

  return (
    <Screen>
      <Title>Characters</Title>
      {failure ? <Alert tone="error" title={failure} /> : null}
      {draft ? (
        <Card>
          <SectionTitle>Character in progress</SectionTitle>
          <Body>{describe(draft)}</Body>
          <Button
            label="Continue"
            accessibilityLabel="Continue the character in progress"
            onPress={() =>
              router.push({ pathname: "/character-draft/[id]", params: { id: draft.id } })
            }
          />
        </Card>
      ) : null}
      <Card>
        <SectionTitle>New character</SectionTitle>
        <Body>
          Eight short steps, with an explanation for each one. Everything is saved as you go.
          {draft ? " The character in progress will no longer be offered here." : ""}
        </Body>
        <Button
          label={isStarting ? "Starting…" : "Create a character"}
          variant={draft ? "secondary" : "primary"}
          busy={isStarting}
          onPress={() => void start()}
        />
      </Card>
      <SectionTitle>My characters</SectionTitle>
      <RequireAccount reason="Sign in to find your characters, the same as on the website. You can prepare one without an account: only saving it needs one.">
        {(account) => <MyCharacters key={account.id} />}
      </RequireAccount>
    </Screen>
  );
}

function MyCharacters(): React.JSX.Element {
  const { data: characters, error, refresh } = useFresh(listMyCharacters);
  return (
    <>
      {error ? <LoadError message={errorMessage(error)} onRetry={refresh} /> : null}
      {!characters && !error ? <Alert title="Loading your characters…" /> : null}
      {characters?.length === 0 ? <Body>You have no character yet.</Body> : null}
      {characters?.map((character) => (
        <CharacterCard key={character.id} character={character} />
      ))}
    </>
  );
}

function CharacterCard({ character }: { character: CharacterSummary }): React.JSX.Element {
  const router = useRouter();
  const { id, name } = character;
  return (
    <Card>
      <SectionTitle>{name}</SectionTitle>
      <Body tone="muted">{describeCharacter(character)}</Body>
      <Button
        label="Open the sheet"
        accessibilityLabel={`Open the sheet of ${name}`}
        onPress={() => router.push({ pathname: "/characters/[id]", params: { id } })}
      />
    </Card>
  );
}

function describe({ choices, step }: CharacterDraft): string {
  const index = CREATION_STEPS.findIndex((item) => item.id === step);
  const name = choices.name ?? classGuide(choices.class)?.name ?? "New character";
  return `${name}, step ${index + 1} of ${CREATION_STEPS.length}: ${CREATION_STEPS[index]?.label}`;
}
