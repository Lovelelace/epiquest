import { signed } from "@epiquest/character-guide";
import type { CharacterAction } from "@epiquest/schemas";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  Body,
  Button,
  Card,
  SectionTitle,
  Stepper,
  TextField,
} from "../../../../shared/components";
import { confirm } from "../../../../shared/confirm";
import type { SheetTabProps } from "../../use-sheet";
import { wholeNumber } from "../../whole-number";
import { RollOptions, RollRow } from "./RollRow";

/** What changes at each fight: hit points, attacks and rests. */
export function PlayTab({ character, sheet }: SheetTabProps): React.JSX.Element {
  const { statistics, attacks } = character;
  return (
    <>
      <HitPoints character={character} sheet={sheet} />
      <Card>
        <SectionTitle>Attacks</SectionTitle>
        <RollRow
          label="Initiative"
          value={signed(statistics.initiative)}
          sheet={sheet}
          kind="initiative"
        />
        {attacks.map((attack) => (
          <View key={attack.slug} style={styles.attack}>
            <RollRow
              label={`Attack: ${attack.name}`}
              value={signed(attack.attackBonus)}
              sheet={sheet}
              kind="attack"
              rollKey={attack.slug}
            />
            <RollRow
              label={`Damage: ${attack.name}`}
              value={`${attack.damage} ${attack.damageType}`}
              sheet={sheet}
              kind="damage"
              rollKey={attack.slug}
            />
          </View>
        ))}
      </Card>
      <RollOptions sheet={sheet} />
      <Rests character={character} sheet={sheet} />
    </>
  );
}

function HitPoints({ character, sheet }: SheetTabProps): React.JSX.Element {
  const { state, statistics } = character;
  const [text, setText] = useState("");
  const [error, setError] = useState<string>();

  async function apply(type: "damage" | "heal" | "temporary-hit-points", done: string) {
    const amount = wholeNumber(text, 1);
    setError(amount === null ? "Write a number from 1 to 1000." : undefined);
    if (amount === null) return;
    // Emptied once done: a second tap must not apply it again.
    if (await sheet.act({ type, amount }, `${amount} ${done}`)) setText("");
  }

  return (
    <Card>
      <SectionTitle>Hit points</SectionTitle>
      <Body>
        {`${state.currentHitPoints} HP of ${statistics.hitPointMaximum}, ${state.temporaryHitPoints} temporary HP.`}
      </Body>
      <TextField
        label="Amount"
        value={text}
        onChangeText={setText}
        keyboardType="number-pad"
        maxLength={4}
        error={error}
      />
      <View style={styles.buttons}>
        <Button
          label="Damage"
          variant="secondary"
          disabled={sheet.isBusy}
          onPress={() => void apply("damage", "damage taken.")}
        />
        <Button
          label="Heal"
          variant="secondary"
          disabled={sheet.isBusy}
          onPress={() => void apply("heal", "HP healed.")}
        />
        <Button
          label="Temporary HP"
          variant="secondary"
          disabled={sheet.isBusy}
          onPress={() => void apply("temporary-hit-points", "temporary HP received.")}
        />
      </View>
    </Card>
  );
}

function Rests({ character, sheet }: SheetTabProps): React.JSX.Element {
  const { hitDiceRemaining } = character.state;
  const { hitDice } = character.statistics;
  const [chosen, setChosen] = useState(1);
  const spent = Math.min(chosen, hitDiceRemaining);

  async function rest(action: CharacterAction, title: string, message: string, done: string) {
    if (await confirm({ title, message, confirmLabel: "Rest" })) await sheet.act(action, done);
  }

  return (
    <Card>
      <SectionTitle>Rests</SectionTitle>
      <Body>{`Hit dice left: ${hitDiceRemaining} of ${hitDice.count} (d${hitDice.die}).`}</Body>
      <Stepper
        label="Hit dice to spend"
        value={spent}
        min={0}
        max={hitDiceRemaining}
        isDisabled={sheet.isBusy}
        onChange={setChosen}
      />
      <Button
        label="Short rest"
        variant="secondary"
        disabled={sheet.isBusy}
        onPress={() =>
          void rest(
            { type: "short-rest", hitDice: spent },
            "Take a short rest?",
            `You spend ${spent} hit ${spent === 1 ? "die" : "dice"} to heal, rolled by the server.`,
            "Short rest finished.",
          )
        }
      />
      <Button
        label="Long rest"
        variant="secondary"
        disabled={sheet.isBusy}
        onPress={() =>
          void rest(
            { type: "long-rest" },
            "Take a long rest?",
            "You get back all your HP and spell slots, and half of your hit dice. Temporary HP are lost.",
            "Long rest finished.",
          )
        }
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  attack: { gap: 8 },
  buttons: { gap: 8 },
});
