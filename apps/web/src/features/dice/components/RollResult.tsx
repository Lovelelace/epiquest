import type { DiceGroupRoll, DiceRoll } from "@epiquest/schemas";

/** Un dé : sa valeur, s'il a été relancé, s'il est écarté. Le sens est dit en toutes lettres. */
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
            {value}, relancé (premier résultat : {from})
          </span>
        </>
      )}
      {kept ? null : <span className="sr-only"> (écarté)</span>}
    </li>
  );
}

function Group({ group }: { group: DiceGroupRoll }) {
  return (
    <li>
      <span className="font-mono">
        {group.count}d{group.sides}
      </span>{" "}
      : sous-total {group.subtotal}
      <ul
        className="mt-1 flex flex-wrap gap-2"
        aria-label={`Dés du groupe ${group.count}d${group.sides}`}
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

/** Résultat détaillé d'un jet : total, dés de chaque groupe, détail lisible. */
export function RollResult({ roll }: { roll: DiceRoll }) {
  return (
    <section aria-labelledby="resultat-titre" className="rounded border border-slate-300 p-4">
      <h2 id="resultat-titre" className="text-xl font-semibold">
        {roll.label ? `${roll.label} : ` : ""}
        <span className="font-mono">{roll.expression}</span>
      </h2>
      <p className="mt-2 text-3xl font-bold">Total : {roll.total}</p>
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
