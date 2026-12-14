import type { PlayerTableView } from "@epiquest/schemas";
import type { ConnectionStatus } from "../use-table-connection";
import { ConnectionStatusBadge } from "./ConnectionStatusBadge";
import type { SendAction } from "./GmControls";
import { PlayerDiceRoller } from "./PlayerDiceRoller";
import { PlayerTokenTable } from "./PlayerTokenTable";
import { RollLog } from "./RollLog";
import { TableMap } from "./TableMap";
import { WallList } from "./WallList";

/**
 * Player view. The player can roll dice (public rolls); no other control changes the game. It
 * only shows what the server sent, already filtered by `projectForPlayers`.
 */
export function PlayerTable({
  view,
  status,
  refusal,
  announcements,
  send,
}: {
  view: PlayerTableView | null;
  status: ConnectionStatus;
  refusal: string | null;
  announcements: readonly string[];
  /** Sends the player's rolls to the server. */
  send: SendAction;
}) {
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">
          {view === null ? "Player view" : `Player view: ${view.map.name}`}
        </h1>
        <ConnectionStatusBadge status={status} refusal={refusal} />
      </header>

      <div aria-live="polite" aria-atomic="false" className="sr-only">
        {announcements.map((message, index) => (
          <p key={`${index}-${message}`}>{message}</p>
        ))}
      </div>

      {view === null ? (
        <p>Loading the table…</p>
      ) : (
        <>
          <section aria-labelledby="player-map-title" className="space-y-3">
            <h2 id="player-map-title" className="text-xl font-semibold">
              Map
            </h2>
            <TableMap
              map={view.map}
              revealedCells={view.revealedCells}
              tokens={view.tokens}
              fog="opaque"
            />
            <PlayerTokenTable tokens={view.tokens} />
            <WallList walls={view.map.walls} />
          </section>
          <PlayerDiceRoller campaignId={view.campaignId} send={send} />
          <section aria-labelledby="player-rolls-title" className="space-y-3">
            <h2 id="player-rolls-title" className="text-xl font-semibold">
              Public rolls
            </h2>
            <RollLog rolls={view.rolls} />
          </section>
        </>
      )}
    </main>
  );
}
