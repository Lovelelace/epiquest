import type { PlayerRoll } from "@epiquest/schemas";

/**
 * Derniers jets, du plus récent au plus ancien, avec qui les a lancés. `isSecret` n'existe que
 * côté MJ.
 */
export function RollLog({ rolls }: { rolls: ReadonlyArray<PlayerRoll & { isSecret?: boolean }> }) {
  if (rolls.length === 0) return <p>Aucun jet pour l'instant.</p>;
  return (
    <ol className="max-w-3xl space-y-1">
      {[...rolls].reverse().map((roll) => (
        <li key={roll.id} className="rounded border border-slate-300 px-3 py-1">
          {roll.isSecret === true ? <span className="mr-2 font-semibold">[Secret]</span> : null}
          <span className="font-semibold">{roll.author.name}</span> ·{" "}
          <span className="font-medium">{roll.label}</span> ({roll.expression}) :{" "}
          <strong>{roll.total}</strong>{" "}
          {/* Détail du moteur : dés gardés et écartés, relances (`2d20kh1 [15, (9)] + 5 = 20`). */}
          <span className="font-mono text-sm text-slate-700">{roll.detail}</span>
        </li>
      ))}
    </ol>
  );
}
