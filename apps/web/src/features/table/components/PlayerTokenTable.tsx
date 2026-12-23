import type { PlayerToken } from "@epiquest/schemas";
import { describeConditions, describeHealth, describePosition, TOKEN_KIND_LABELS } from "../labels";

/** Text alternative to the map for players: a real, navigable table (A11Y-11). */
export function PlayerTokenTable({ tokens }: { tokens: readonly PlayerToken[] }) {
  if (tokens.length === 0) return <p>No visible tokens.</p>;
  return (
    <table className="w-full max-w-3xl border-collapse text-left">
      <caption className="sr-only">Visible tokens on the map</caption>
      <thead>
        <tr className="border-b border-tavern-500">
          <th scope="col" className="py-1 pr-4">
            Name
          </th>
          <th scope="col" className="py-1 pr-4">
            Type
          </th>
          <th scope="col" className="py-1 pr-4">
            Position
          </th>
          <th scope="col" className="py-1 pr-4">
            Health
          </th>
          <th scope="col" className="py-1">
            Conditions
          </th>
        </tr>
      </thead>
      <tbody>
        {tokens.map((token) => (
          <tr key={token.id} className="border-b border-tavern-750">
            <th scope="row" className="py-1 pr-4 font-medium">
              {token.name}
              {token.isMine ? <span className="font-normal text-gold-300"> (yours)</span> : null}
            </th>
            <td className="py-1 pr-4">{TOKEN_KIND_LABELS[token.kind]}</td>
            <td className="py-1 pr-4">{describePosition(token.position)}</td>
            <td className="py-1 pr-4">{describeHealth(token.health)}</td>
            <td className="py-1">{describeConditions(token.conditions)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
