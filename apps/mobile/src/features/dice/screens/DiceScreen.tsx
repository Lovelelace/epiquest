import { useLocalSearchParams, useRouter } from "expo-router";
import { type ComponentRef, useEffect, useRef } from "react";
import type { ScrollView } from "react-native";
import { Button, Screen, Title } from "../../../shared/components";
import { postDiceRoll } from "../api";
import { DiceRoller, RollButton } from "../components/DiceRoller";
import { useDiceRoller } from "../use-dice-roller";

/** Dice roller: the server rolls the values, the tray shows them. */
export default function DiceScreen(): React.JSX.Element {
  const router = useRouter();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const roller = useDiceRoller((expression) => postDiceRoll({ expression }));
  const { setUp } = roller;

  // "Roll again" in the history brings back here with the roll to rebuild.
  const { again, expression: past } = useLocalSearchParams<{
    again?: string;
    expression?: string;
  }>();
  useEffect(() => {
    if (past) setUp(past);
  }, [again, past, setUp]);

  return (
    <Screen
      scrollRef={scroll}
      footer={
        <RollButton
          roller={roller}
          onPress={() => {
            scroll.current?.scrollTo({ y: 0 });
            void roller.launch();
          }}
        />
      }
    >
      <Title>Dice</Title>
      <DiceRoller roller={roller} />
      <Button
        label="Roll history"
        variant="secondary"
        disabled={roller.isBusy}
        onPress={() => router.push("/dice-history")}
      />
    </Screen>
  );
}
