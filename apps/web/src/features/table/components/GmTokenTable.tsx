import type { TableToken } from "@epiquest/schemas";
import { describeConditions, describePosition, TOKEN_KIND_LABELS } from "../labels";
import { describeDistance } from "../movement";
import type { TablePlayer } from "../players";

/** Text alternative to the map for the GM: everything, including what is hidden. */
export function GmTokenTable({
  tokens,
  players = [],
}: {
  tokens: readonly TableToken[];
  players?: readonly TablePlayer[];
}) {
  return (
    <div
      className="overflow-x-auto"
      tabIndex={0}
      role="region"
      aria-label="Token list, scrolls sideways"
    >
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">All tokens on the map</caption>
        <thead>
          <tr className="border-b border-tavern-500">
            <th scope="col" className="py-1 pr-3">
              Name
            </th>
            <th scope="col" className="py-1 pr-3">
              Type
            </th>
            <th scope="col" className="py-1 pr-3">
              Position
            </th>
            <th scope="col" className="py-1 pr-3">
              HP
            </th>
            <th scope="col" className="py-1 pr-3">
              <abbr title="Armor Class">AC</abbr>
            </th>
            <th scope="col" className="py-1 pr-3">
              Conditions
            </th>
            <th scope="col" className="py-1 pr-3">
              Seen by players
            </th>
            <th scope="col" className="py-1 pr-3">
              Player
            </th>
            <th scope="col" className="py-1 pr-3">
              Movement left
            </th>
            <th scope="col" className="py-1">
              GM notes
            </th>
          </tr>
        </thead>
        <tbody>
          {tokens.map((token) => (
            <tr key={token.id} className="border-b border-tavern-750 align-top">
              <th scope="row" className="py-1 pr-3 font-medium">
                {token.name}
              </th>
              <td className="py-1 pr-3">{TOKEN_KIND_LABELS[token.kind]}</td>
              <td className="py-1 pr-3">{describePosition(token.position)}</td>
              <td className="py-1 pr-3 whitespace-nowrap">
                {token.hitPoints === null
                  ? "—"
                  : `${token.hitPoints.current} / ${token.hitPoints.maximum}`}
              </td>
              <td className="py-1 pr-3">{token.armorClass ?? "—"}</td>
              <td className="py-1 pr-3">{describeConditions(token.conditions)}</td>
              <td className="py-1 pr-3">{token.isVisibleToPlayers ? "Yes" : "No (hidden)"}</td>
              <td className="py-1 pr-3">
                {token.ownerId === null
                  ? "—"
                  : (players.find((player) => player.id === token.ownerId)?.name ??
                    "A former player")}
              </td>
              <td className="py-1 pr-3 whitespace-nowrap">
                {describeDistance(
                  Math.max(0, token.speed + token.extraMovement - token.movementUsed),
                )}{" "}
                of {describeDistance(token.speed)}
              </td>
              <td className="py-1 text-sm">{token.gmNotes === "" ? "—" : token.gmNotes}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
