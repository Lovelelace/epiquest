import type { Character } from "@epiquest/schemas";
import { useLocalSearchParams } from "expo-router";
import { type ComponentRef, useRef, useState } from "react";
import { type ScrollView, StyleSheet, View } from "react-native";
import { errorMessage } from "../../../shared/api";
import { Alert, Body, LoadError, Screen, Tabs, Title } from "../../../shared/components";
import { colors } from "../../../shared/theme";
import { GearTab } from "../components/sheet/GearTab";
import { MoreTab } from "../components/sheet/MoreTab";
import { PlayTab } from "../components/sheet/PlayTab";
import { RollsTab } from "../components/sheet/RollsTab";
import { SpellsTab } from "../components/sheet/SpellsTab";
import { useSheet } from "../use-sheet";

/** A character's sheet, to play with: every roll and every change is made by the server. */
export default function SheetScreen(): React.JSX.Element {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Sheet key={id} id={id} />;
}

type Tab = "play" | "rolls" | "spells" | "gear" | "more";
const TABS: { value: Tab; label: string }[] = [
  { value: "play", label: "Play" },
  { value: "rolls", label: "Rolls" },
  { value: "spells", label: "Spells" },
  { value: "gear", label: "Gear" },
  { value: "more", label: "More" },
];

function Sheet({ id }: { id: string }): React.JSX.Element {
  const sheet = useSheet(id);
  const [tab, setTab] = useState<Tab>("play");
  const [notes, setNotes] = useState<string | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const { character, error, result } = sheet;

  if (!character)
    return (
      <Screen hasHeader>
        {error ? (
          <LoadError message={errorMessage(error)} onRetry={sheet.refresh} />
        ) : (
          <Alert title="Loading the character…" />
        )}
      </Screen>
    );

  const props = { character, sheet };
  const isCaster = character.statistics.spellcasting !== null;
  return (
    <Screen
      hasHeader
      scrollRef={scroll}
      top={
        <>
          <Summary character={character} />
          <Tabs
            tabs={TABS.filter(({ value }) => value !== "spells" || isCaster)}
            value={tab}
            onChange={(next) => {
              setTab(next);
              sheet.say(null);
              scroll.current?.scrollTo({ y: 0, animated: false });
            }}
          />
        </>
      }
      // Always in sight, wherever the roll or the change was asked.
      footer={result ? <Alert {...result} /> : null}
    >
      {tab === "play" ? <PlayTab {...props} /> : null}
      {tab === "rolls" ? <RollsTab {...props} /> : null}
      {tab === "spells" ? <SpellsTab {...props} /> : null}
      {tab === "gear" ? <GearTab {...props} /> : null}
      {tab === "more" ? <MoreTab {...props} notes={notes} onNotesChange={setNotes} /> : null}
    </Screen>
  );
}

/** Who it is and what matters in a fight, above every tab. */
function Summary({ character }: { character: Character }): React.JSX.Element {
  const { name, level, state, statistics } = character;
  const temporary = state.temporaryHitPoints > 0 ? ` (+${state.temporaryHitPoints})` : "";
  const origin = [character.species, character.class, character.subclass, character.background]
    .flatMap((item) => (item ? [item.name] : []))
    .join(" · ");
  return (
    <View style={styles.summary}>
      <Title>{name}</Title>
      <Body tone="muted">{`Level ${level} · ${origin}`}</Body>
      <Body tone="strong">
        {`HP ${state.currentHitPoints} of ${statistics.hitPointMaximum}${temporary} · AC ${statistics.armorClass} · Speed ${statistics.speed} ft`}
      </Body>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: {
    gap: 2,
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: colors["tavern-900"],
  },
});
