import { COIN_NAMES, ENCUMBRANCE_LABELS } from "@epiquest/character-guide";
import { type Coin, COIN_VALUES_IN_COPPER, COINS, totalInCopper } from "@epiquest/rules";
import type { InventoryItem } from "@epiquest/schemas";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { errorMessage } from "../../../../shared/api";
import {
  Body,
  Button,
  Card,
  Checkbox,
  SectionTitle,
  Segments,
  TextField,
} from "../../../../shared/components";
import { searchItems, type SrdOption } from "../../api";
import type { SheetState, SheetTabProps } from "../../use-sheet";
import { wholeNumber } from "../../whole-number";

/** What the character carries: items, weight and money. */
export function GearTab({ character, sheet }: SheetTabProps): React.JSX.Element {
  const { inventory } = character.state;
  const { weight, capacity, encumbrance } = character.statistics.carrying;
  return (
    <>
      <Money character={character} sheet={sheet} />
      <Card>
        <SectionTitle>Inventory</SectionTitle>
        <Body>
          {`Weight carried: ${weight} lb of ${capacity} lb (${ENCUMBRANCE_LABELS[encumbrance]}).`}
        </Body>
        {inventory.length === 0 ? <Body>Nothing yet.</Body> : null}
        {inventory.map((item) => (
          <Item key={item.slug} item={item} sheet={sheet} />
        ))}
      </Card>
      <AddItem sheet={sheet} />
    </>
  );
}

function Item({ item, sheet }: { item: InventoryItem; sheet: SheetState }): React.JSX.Element {
  const { slug, name, quantity, weight, isEquipped } = item;
  return (
    <View style={styles.item}>
      <Checkbox
        label={`${name} × ${quantity}`}
        description={`${isEquipped ? "Equipped" : "Tap to equip"} · ${weight * quantity} lb`}
        isChecked={isEquipped}
        onChange={(next) =>
          void sheet.act(
            { type: "equip-item", slug, isEquipped: next },
            `${name} ${next ? "equipped" : "stowed"}.`,
          )
        }
      />
      <View style={styles.buttons}>
        <View style={styles.button}>
          <Button
            label="Remove 1"
            accessibilityLabel={`Remove 1 ${name}`}
            variant="quiet"
            disabled={sheet.isBusy}
            onPress={() =>
              void sheet.act({ type: "remove-item", slug, quantity: 1 }, `1 ${name} removed.`)
            }
          />
        </View>
        <View style={styles.button}>
          <Button
            label="Add 1"
            accessibilityLabel={`Add 1 ${name}`}
            variant="quiet"
            disabled={sheet.isBusy}
            onPress={() =>
              void sheet.act({ type: "add-item", slug, quantity: 1 }, `1 ${name} added.`)
            }
          />
        </View>
      </View>
    </View>
  );
}

function AddItem({ sheet }: { sheet: SheetState }): React.JSX.Element {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<SrdOption[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  async function search() {
    const name = query.trim();
    if (!name || isSearching) return;
    setIsSearching(true);
    try {
      const found = await searchItems(name);
      setItems(found);
      sheet.say({
        tone: "info",
        title:
          found.length === 0
            ? "No item found."
            : `${found.length} ${found.length === 1 ? "item" : "items"} found.`,
      });
    } catch (error) {
      sheet.say({ tone: "error", title: errorMessage(error) });
    } finally {
      setIsSearching(false);
    }
  }

  return (
    <Card>
      <SectionTitle>Add an item</SectionTitle>
      <TextField
        label="Item name"
        hint="In English, as in the rules: rope, dagger, potion…"
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        returnKeyType="search"
        onSubmitEditing={() => void search()}
      />
      <Button
        label={isSearching ? "Searching…" : "Search"}
        variant="secondary"
        busy={isSearching}
        onPress={() => void search()}
      />
      {items.map(({ slug, name }) => (
        <Button
          key={slug}
          label={`Add ${name}`}
          variant="quiet"
          disabled={sheet.isBusy}
          onPress={() => void sheet.act({ type: "add-item", slug, quantity: 1 }, `${name} added.`)}
        />
      ))}
    </Card>
  );
}

function Money({ character, sheet }: SheetTabProps): React.JSX.Element {
  const { money } = character.state;
  const [text, setText] = useState("");
  const [error, setError] = useState<string>();
  const [coin, setCoin] = useState<Coin>("gp");
  const total = totalInCopper(money) / COIN_VALUES_IN_COPPER.gp;

  async function change(sign: 1 | -1) {
    const amount = wholeNumber(text, 1);
    setError(amount === null ? "Write a number from 1 to 1000." : undefined);
    if (amount === null) return;
    const done = `${amount} ${coin} ${sign === 1 ? "received" : "spent"}.`;
    if (await sheet.act({ type: "money", delta: { [coin]: sign * amount } }, done)) setText("");
  }

  return (
    <Card>
      <SectionTitle>Money</SectionTitle>
      <Body>
        {`${COINS.map((item) => `${money[item]} ${item}`).join(", ")} (${total} gp in total).`}
      </Body>
      <TextField
        label="Amount"
        value={text}
        onChangeText={setText}
        keyboardType="number-pad"
        maxLength={4}
        error={error}
      />
      <Segments
        legend="Coin"
        segments={COINS.map((value) => ({
          value,
          label: value,
          accessibilityLabel: COIN_NAMES[value],
        }))}
        value={coin}
        onChange={setCoin}
      />
      <View style={styles.buttons}>
        <View style={styles.button}>
          <Button
            label="Receive"
            variant="secondary"
            disabled={sheet.isBusy}
            onPress={() => void change(1)}
          />
        </View>
        <View style={styles.button}>
          <Button
            label="Spend"
            variant="secondary"
            disabled={sheet.isBusy}
            onPress={() => void change(-1)}
          />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  item: { gap: 8 },
  buttons: { flexDirection: "row", gap: 8 },
  button: { flex: 1 },
});
