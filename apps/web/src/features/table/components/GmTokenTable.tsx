import type { TableToken } from "@epiquest/schemas";
import { describePosition, TOKEN_KIND_LABELS } from "../labels";

/** Text alternative to the map for the GM: everything, including what is hidden. */
export function GmTokenTable({ tokens }: { tokens: readonly TableToken[] }) {
  return (
    <table className="w-full border-collapse text-left">
      <caption className="sr-only">All tokens on the map</caption>
      <thead>
        <tr className="border-b border-slate-700">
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
            HP
          </th>
          <th scope="col" className="py-1 pr-4">
            Seen by players
          </th>
          <th scope="col" className="py-1">
            GM notes
          </th>
        </tr>
      </thead>
      <tbody>
        {tokens.map((token) => (
          <tr key={token.id} className="border-b border-slate-200 align-top">
            <th scope="row" className="py-1 pr-4 font-medium">
              {token.name}
            </th>
            <td className="py-1 pr-4">{TOKEN_KIND_LABELS[token.kind]}</td>
            <td className="py-1 pr-4">{describePosition(token.position)}</td>
            <td className="py-1 pr-4">
              {token.hitPoints === null
                ? "—"
                : `${token.hitPoints.current} / ${token.hitPoints.maximum}`}
            </td>
            <td className="py-1 pr-4">{token.isVisibleToPlayers ? "Yes" : "No (hidden)"}</td>
            <td className="py-1 text-sm">{token.gmNotes === "" ? "—" : token.gmNotes}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
