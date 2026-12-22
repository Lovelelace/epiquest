import { cellKey } from "@epiquest/rules";
import {
  describePosition,
  type GridPosition,
  type PlayerTableView,
  type PlayerToken,
  reachableFrom,
  TABLE_EVENTS,
  walkPermission,
} from "@epiquest/schemas";
import { useMemo, useState } from "react";
import { errorMessage } from "../../shared/api";
import type { SendToTable } from "./use-player-table";

export interface Walk {
  /** The player's token about to move, or `null`. */
  selected: PlayerToken | null;
  /** Cells it can walk to, by `cellKey`; `null` when it cannot move. */
  reachable: ReadonlyMap<string, number> | null;
  isWalking: boolean;
  /** What to do next, or how the last walk went. */
  message: string;
  select: (token: PlayerToken | null) => void;
  walkTo: (cell: GridPosition) => void;
  /**
   * A tap on the map: picks the player's token `near` it, then a highlighted cell; elsewhere, lets
   * go. Returns the token just picked, or `null`.
   */
  tap: (cell: GridPosition, near: PlayerToken | null) => PlayerToken | null;
}

/** Walking one's own token. The server checks the walk again: it alone moves the token. */
export function useWalk(view: PlayerTableView, send: SendToTable): Walk {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isWalking, setIsWalking] = useState(false);
  const [message, setMessage] = useState("");

  // Found again in each view: it may have moved, been given to someone else or left the map.
  const selected = view.tokens.find((token) => token.isMine && token.id === selectedId) ?? null;
  const reachable = useMemo(
    () => (selected && walkPermission(view, selected).ok ? reachableFrom(view, selected) : null),
    [view, selected],
  );

  function select(token: PlayerToken | null) {
    setSelectedId(token?.id ?? null);
    if (!token) return setMessage("");
    const permission = walkPermission(view, token);
    setMessage(permission.ok ? `${token.name}: tap a highlighted cell.` : permission.reason);
  }

  async function walk(token: PlayerToken, cell: GridPosition) {
    setIsWalking(true);
    try {
      await send(TABLE_EVENTS.moveOwnToken, { tokenId: token.id, position: cell });
      setMessage(`${token.name} walked to ${describePosition(cell)}.`);
    } catch (error) {
      setMessage(`${token.name} did not move: ${errorMessage(error)}`);
    } finally {
      setIsWalking(false);
    }
  }

  function walkTo(cell: GridPosition) {
    if (selected && !isWalking) void walk(selected, cell);
  }

  function tap(cell: GridPosition, near: PlayerToken | null) {
    if (selected && reachable?.has(cellKey(cell))) {
      walkTo(cell);
      return null;
    }
    const picked = view.playersMoveTokens && near?.id !== selected?.id ? near : null;
    select(picked);
    return picked;
  }

  return { selected, reachable, isWalking, message, select, walkTo, tap };
}
