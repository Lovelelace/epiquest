import { classGuide, CREATION_STEPS } from "@epiquest/character-guide";
import type { CharacterDraft } from "@epiquest/schemas";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ApiError, errorMessage } from "../../../shared/api";
import { Alert, Body, Button, Card, Screen, SectionTitle, Title } from "../../../shared/components";
import { createDraft, getDraft } from "../api";
import { forgetDraftId, readDraftId, storeDraftId } from "../draft-storage";

/** Start a character, or go on with the one started on this phone. */
export default function CharactersScreen(): React.JSX.Element {
  const router = useRouter();
  const [draft, setDraft] = useState<CharacterDraft | null>(null);
  const [failure, setFailure] = useState("");
  const [isStarting, setIsStarting] = useState(false);

  // Read again each time the tab comes back: the draft has moved on, or is finished.
  useFocusEffect(
    useCallback(() => {
      let isCurrent = true;
      const find = async () => {
        const id = await readDraftId();
        try {
          const found = id ? await getDraft(id) : null;
          if (isCurrent) setDraft(found);
        } catch (error) {
          if (error instanceof ApiError && error.status === 404) await forgetDraftId();
          else if (isCurrent) setFailure(errorMessage(error));
          if (isCurrent) setDraft(null);
        }
      };
      setFailure("");
      void find();
      return () => {
        isCurrent = false;
      };
    }, []),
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
    </Screen>
  );
}

function describe({ choices, step }: CharacterDraft): string {
  const index = CREATION_STEPS.findIndex((item) => item.id === step);
  const name = choices.name ?? classGuide(choices.class)?.name ?? "New character";
  return `${name}, step ${index + 1} of ${CREATION_STEPS.length}: ${CREATION_STEPS[index]?.label}`;
}
