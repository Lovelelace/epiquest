import type { PlayerRoll } from "@epiquest/schemas";

/**
 * Latest rolls, from newest to oldest, with who made them. `isSecret` only exists on the GM
 * side.
 */
export function RollLog({ rolls }: { rolls: ReadonlyArray<PlayerRoll & { isSecret?: boolean }> }) {
  if (rolls.length === 0) return <p>No rolls yet.</p>;
  return (
    <ol className="max-w-3xl space-y-1">
      {[...rolls].reverse().map((roll) => (
        <li key={roll.id} className="rounded border border-slate-300 px-3 py-1">
          {roll.isSecret === true ? <span className="mr-2 font-semibold">[Secret]</span> : null}
          <span className="font-semibold">{roll.author.name}</span> ·{" "}
          <span className="font-medium">{roll.label}</span> ({roll.expression}):{" "}
          <strong>{roll.total}</strong>{" "}
          {/* Engine detail: kept and dropped dice, rerolls (`2d20kh1 [15, (9)] + 5 = 20`). */}
          <span className="font-mono text-sm text-slate-700">{roll.detail}</span>
        </li>
      ))}
    </ol>
  );
}
