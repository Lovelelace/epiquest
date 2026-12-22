import {
  diceProbabilities,
  formatChance,
  parseDiceExpression,
  probabilityAtLeast,
} from "@epiquest/rules";
import { useMemo, useState } from "react";
import { Body, Card, SectionTitle, TextField } from "../../../shared/components";

/** The chance of reaching a value with the dice chosen: an Armor Class, a difficulty (DC). */
export function DiceOdds({ expression }: { expression: string }): React.JSX.Element {
  const [target, setTarget] = useState("");
  const goal = /^\d+$/.test(target) ? Number(target) : null;

  const chance = useMemo(() => {
    if (goal === null || expression === "") return null;
    return probabilityAtLeast(diceProbabilities(parseDiceExpression(expression)), goal);
  }, [expression, goal]);

  return (
    <Card>
      <SectionTitle>Odds</SectionTitle>
      <TextField
        label="Reach at least"
        hint="A target's Armor Class or the difficulty (DC) of a check."
        value={target}
        onChangeText={setTarget}
        keyboardType="number-pad"
        maxLength={3}
      />
      {chance === null ? null : (
        <Body tone="strong" accessibilityLiveRegion="polite">
          {`${formatChance(chance)} chance to reach ${goal} with ${expression}`}
        </Body>
      )}
    </Card>
  );
}
