import type { DiceGroupRoll, DiceRoll } from "@epiquest/schemas";
import { useId } from "react";

/** One die: its value, whether it was rerolled or dropped. The meaning is spelled out. */
function Die({ value, from, kept }: { value: number; from: number | null; kept: boolean }) {
  return (
    <li
      className={`rounded border px-2 py-1 font-mono ${
        kept ? "border-slate-500" : "border-dashed border-slate-400 text-slate-600 line-through"
      }`}
    >
      {from === null ? (
        value
      ) : (
        <>
          <span aria-hidden="true">
            {from}→{value}
          </span>
          <span className="sr-only">
            {value}, rerolled (first result: {from})
          </span>
        </>
      )}
      {kept ? null : <span className="sr-only"> (dropped)</span>}
    </li>
  );
}

function Group({ group }: { group: DiceGroupRoll }) {
  return (
    <li>
      <span className="font-mono">
        {group.count}d{group.sides}
      </span>{" "}
      : subtotal {group.subtotal}
      <ul
        className="mt-1 flex flex-wrap gap-2"
        aria-label={`Dice in group ${group.count}d${group.sides}`}
      >
        {group.rolls.map((value, index) => (
          <Die
            key={index}
            value={value}
            from={group.rerolledFrom[index] ?? null}
            kept={group.kept[index] ?? true}
          />
        ))}
      </ul>
    </li>
  );
}

/**
 * Detailed result of a roll: total, dice of each group, readable breakdown. `heading` sets the
 * heading level, to fit into the host page (`h3` in the history).
 */
export function RollResult({ roll, heading = "h2" }: { roll: DiceRoll; heading?: "h2" | "h3" }) {
  const id = useId();
  const Heading = heading;
  return (
    <section aria-labelledby={`${id}-title`} className="rounded border border-slate-300 p-4">
      <Heading id={`${id}-title`} className="text-xl font-semibold">
        {roll.label ? `${roll.label}: ` : ""}
        <span className="font-mono">{roll.expression}</span>
      </Heading>
      <p className="mt-2 text-3xl font-bold">Total: {roll.total}</p>
      {roll.groups.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {roll.groups.map((group, index) => (
            <Group key={index} group={group} />
          ))}
        </ul>
      ) : null}
      <p className="mt-3 font-mono text-sm text-slate-700">{roll.detail}</p>
    </section>
  );
}
