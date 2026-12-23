import { CREATION_STEPS, reviewRows } from "@epiquest/character-guide";
import type { WizardStep } from "@epiquest/schemas";
import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { errorMessage } from "../../../shared/api";
import {
  Alert,
  Body,
  Button,
  Card,
  RadioList,
  SectionTitle,
  TextField,
} from "../../../shared/components";
import { colors } from "../../../shared/theme";
import { useLoaded } from "../../../shared/use-loaded";
import { RequireAccount } from "../../account";
import { createCharacter, getCreationPreview, listOptions } from "../api";
import { forgetDraftId } from "../draft-storage";
import type { DraftEditor } from "../use-draft";
import { StatisticsSummary } from "./StatisticsSummary";

const loadNames = async (): Promise<Record<string, string>> => {
  const lists = await Promise.all((["classes", "backgrounds"] as const).map(listOptions));
  return Object.fromEntries(lists.flat().map(({ slug, name }) => [slug, name]));
};

/** "high-elf" → "High Elf": the lists leave subspecies out. */
const fromSlug = (slug: string) =>
  slug.replace(
    /(^|-)(\w)/g,
    (_, dash: string, letter: string) => (dash ? " " : "") + letter.toUpperCase(),
  );

/** Name, last check of every choice, statistics, then the creation. */
export function SummaryStep({
  editor,
  goTo,
}: {
  editor: DraftEditor;
  goTo: (step: WizardStep) => void;
}): React.JSX.Element {
  const { draft, options, update, saveAll } = editor;
  const { choices } = draft;
  const router = useRouter();
  const [name, setName] = useState(choices.name ?? "");
  const [isCreating, setIsCreating] = useState(false);
  const [failure, setFailure] = useState("");
  const names = useLoaded("names", loadNames);
  const loadPreview = useCallback(() => getCreationPreview(draft.id), [draft.id]);
  const preview = useLoaded(draft.updatedAt, loadPreview);

  const typed = name.trim();
  const species = choices.species ? { [choices.species]: fromSlug(choices.species) } : {};
  const rows = reviewRows(draft, options, { ...names.data, ...species });
  const hasSubclass = options !== null && options.subclass.level <= 1;
  const isReady = CREATION_STEPS.every(
    (step) =>
      step.missing({ ...draft, choices: { ...choices, name: typed || null } }, options) === null,
  );

  async function create() {
    setFailure("");
    setIsCreating(true);
    try {
      // The keyboard may still be open: the name goes first.
      if (typed !== choices.name) await saveAll([{ choices: { name: typed } }]);
      const character = await createCharacter(draft.id);
      await forgetDraftId();
      router.dismissTo("/characters");
      router.push({ pathname: "/characters/[id]", params: { id: character.id } });
    } catch (error) {
      setFailure(errorMessage(error));
      preview.retry();
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <>
      <TextField
        label="Character name"
        value={name}
        onChangeText={setName}
        onEndEditing={() => {
          if (typed !== (choices.name ?? "")) update({ name: typed || null });
        }}
        maxLength={80}
        autoComplete="off"
      />
      {hasSubclass ? (
        <RadioList
          legend="Subclass"
          options={options.subclass.options.map((item) => ({ value: item.slug, label: item.name }))}
          value={choices.subclass}
          onChange={(subclass) => update({ subclass })}
        />
      ) : null}
      <Card>
        <SectionTitle>Check your choices</SectionTitle>
        <Body>Nothing is final until you create the character.</Body>
        {rows.map((row) => {
          const step = CREATION_STEPS.find((item) => item.id === row.step);
          const missing = step?.missing(draft, options);
          return (
            <View key={row.step} style={styles.row}>
              <View accessible style={styles.text}>
                <Body tone="strong">{step?.label}</Body>
                {row.value ? <Body>{row.value}</Body> : null}
                {missing ? <Body style={styles.missing}>{`⚠ ${missing}`}</Body> : null}
              </View>
              <Button
                label="Change"
                accessibilityLabel={`Change ${step?.label.toLowerCase()}`}
                variant="quiet"
                onPress={() => goTo(row.step)}
              />
            </View>
          );
        })}
      </Card>
      {preview.data?.violations.length ? (
        <Alert title="To fix before creating the character">
          {preview.data.violations.map(({ message }) => `• ${message}`).join("\n")}
        </Alert>
      ) : null}
      {preview.data?.statistics ? <StatisticsSummary statistics={preview.data.statistics} /> : null}
      {failure ? <Alert tone="error" title={failure} /> : null}
      <RequireAccount reason="Sign in or create an account to save this character. You come back here afterwards, with your choices.">
        {() => (
          <>
            <Button
              label={isCreating ? "Creating…" : "Create the character"}
              busy={isCreating}
              disabled={!isReady}
              onPress={() => void create()}
            />
            {isReady ? null : <Body tone="muted">Give a name and complete every step first.</Body>}
          </>
        )}
      </RequireAccount>
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors["tavern-600"],
  },
  text: { flex: 1 },
  missing: { color: colors["danger-300"] },
});
