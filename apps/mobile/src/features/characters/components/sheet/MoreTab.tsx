import { mainStatistics } from "@epiquest/character-guide";
import { MAX_SUPPORTED_LEVEL } from "@epiquest/rules";
import type { Character } from "@epiquest/schemas";
import { useRouter } from "expo-router";
import { useCallback } from "react";
import { View } from "react-native";
import {
  Alert,
  Body,
  Button,
  Card,
  Disclosure,
  Facts,
  LoadError,
  SectionTitle,
  TextField,
} from "../../../../shared/components";
import { useLoaded } from "../../../../shared/use-loaded";
import { getHistory } from "../../api";
import type { SheetTabProps } from "../../use-sheet";

const MAX_NOTES_LENGTH = 10_000;

/** Level, statistics, features, notes and history. */
export function MoreTab({
  character,
  sheet,
  notes,
  onNotesChange,
}: SheetTabProps & {
  /** Notes being written, kept by the screen while the other tabs are used; `null`: none. */
  notes: string | null;
  onNotesChange: (notes: string | null) => void;
}): React.JSX.Element {
  const router = useRouter();
  const { id, level, statistics, features, state } = character;
  const hasNewNotes = notes !== null && notes !== state.notes;
  return (
    <>
      <Card>
        <SectionTitle>Level up</SectionTitle>
        {level < MAX_SUPPORTED_LEVEL ? (
          <Button
            label={`Go to level ${level + 1}`}
            variant="secondary"
            onPress={() => router.push({ pathname: "/level-up/[id]", params: { id } })}
          />
        ) : (
          <Body>{`Level ${MAX_SUPPORTED_LEVEL} is the highest supported level.`}</Body>
        )}
      </Card>
      <Card>
        <SectionTitle>Statistics</SectionTitle>
        <Facts facts={mainStatistics(statistics).map(([label, value]) => ({ label, value }))} />
      </Card>
      <Card>
        <SectionTitle>Features</SectionTitle>
        <Body>
          {features.map((feature) => `${feature.name} (level ${feature.level})`).join(", ") ||
            "None"}
        </Body>
      </Card>
      <Card>
        <TextField
          label="Notes"
          value={notes ?? state.notes}
          onChangeText={onNotesChange}
          maxLength={MAX_NOTES_LENGTH}
          multiline
        />
        {hasNewNotes ? <Body tone="muted">Not saved yet.</Body> : null}
        <Button
          label="Save the notes"
          variant="secondary"
          disabled={sheet.isBusy || !hasNewNotes}
          onPress={() => void sheet.act({ type: "notes", notes: notes ?? "" }, "Notes saved.")}
        />
      </Card>
      <Card>
        <Disclosure label="History">
          <History character={character} />
        </Disclosure>
      </Card>
    </>
  );
}

const time = new Intl.DateTimeFormat("en-US", { dateStyle: "short", timeStyle: "short" });

/** Loaded when it is unfolded, then again after each change. */
function History({ character }: { character: Character }): React.JSX.Element {
  const { id, updatedAt } = character;
  const {
    data: entries,
    error,
    retry,
  } = useLoaded(
    updatedAt,
    useCallback(() => getHistory(id), [id]),
  );
  if (error) return <LoadError message={error} onRetry={retry} />;
  if (!entries) return <Alert title="Loading the history…" />;
  return (
    <>
      {entries.map((entry) => (
        <View key={entry.id} accessible>
          <Body>{entry.summary}</Body>
          <Body tone="muted">{time.format(new Date(entry.at))}</Body>
        </View>
      ))}
    </>
  );
}
