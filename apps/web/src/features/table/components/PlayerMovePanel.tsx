"use client";

import type { GridPosition, PlayerTableView } from "@epiquest/schemas";
import { useId, type KeyboardEvent } from "react";
import { Button } from "@/shared/components";
import { describePosition } from "../labels";
import { describeDistance, reachableFrom, walkPermission } from "../movement";

/** One step per direction: the arrow keys, and the buttons for the diagonals too. */
const STEPS: { label: string; key?: string; column: number; row: number }[] = [
  { label: "Up left", column: -1, row: -1 },
  { label: "Up", key: "ArrowUp", column: 0, row: -1 },
  { label: "Up right", column: 1, row: -1 },
  { label: "Left", key: "ArrowLeft", column: -1, row: 0 },
  { label: "Right", key: "ArrowRight", column: 1, row: 0 },
  { label: "Down left", column: -1, row: 1 },
  { label: "Down", key: "ArrowDown", column: 0, row: 1 },
  { label: "Down right", column: 1, row: 1 },
];

/**
 * The player's own tokens, with their movement left, and the keyboard way to walk them (A11Y-05):
 * the map does the same with a click on the token, then on a highlighted cell.
 */
export function PlayerMovePanel({
  view,
  selectedId,
  onSelect,
  onWalk,
  feedback,
}: {
  view: PlayerTableView;
  selectedId: string | null;
  onSelect: (tokenId: string | null) => void;
  onWalk: (tokenId: string, cell: GridPosition) => void;
  /** Outcome of the last attempt, announced. */
  feedback: string;
}) {
  const ids = useId();
  const mine = view.tokens.filter((token) => token.isMine);

  return (
    <section
      aria-labelledby={`${ids}-title`}
      className="space-y-3 rounded-xl border border-tavern-600 bg-tavern-850 p-4 text-parchment-100"
    >
      <h2 id={`${ids}-title`} className="font-display text-lg font-bold text-parchment-50">
        My tokens
      </h2>
      {mine.length === 0 ? (
        <p className="text-sm text-parchment-300">The GM has not given you a token yet.</p>
      ) : view.playersMoveTokens ? (
        <p className="text-sm text-parchment-300">
          Click your token (★) on the map, then a highlighted cell; or choose it here and walk it
          with the arrow keys.
        </p>
      ) : (
        <p className="text-sm text-parchment-300">In this game, only the GM moves the tokens.</p>
      )}
      <p role="status" className="min-h-6 text-sm font-medium text-gold-300">
        {feedback}
      </p>
      <ul className="space-y-3">
        {mine.map((token) => {
          const permission = walkPermission(view, token);
          const isSelected = token.id === selectedId;
          const reachable = isSelected && permission.ok ? reachableFrom(view, token) : null;
          const step = (delta: { column: number; row: number }) =>
            onWalk(token.id, {
              column: token.position.column + delta.column,
              row: token.position.row + delta.row,
            });
          const onKeyDown = (event: KeyboardEvent<HTMLFieldSetElement>) => {
            const delta = STEPS.find((candidate) => candidate.key === event.key);
            if (delta === undefined) return;
            event.preventDefault();
            step(delta);
          };
          return (
            <li key={token.id} className="space-y-2 rounded-lg border border-tavern-700 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p>
                  <span className="font-semibold text-parchment-50">{token.name}</span>,{" "}
                  {describePosition(token.position)}
                </p>
                {view.playersMoveTokens ? (
                  <Button
                    size="sm"
                    variant={isSelected ? "secondary" : "quiet"}
                    aria-pressed={isSelected}
                    onClick={() => onSelect(isSelected ? null : token.id)}
                  >
                    {isSelected ? "Stop moving" : "Move"}
                  </Button>
                ) : null}
              </div>
              {token.movement === null ? null : (
                <p className="text-sm">
                  Movement left: {describeDistance(token.movement.left)} of{" "}
                  {describeDistance(token.movement.speed)}.
                </p>
              )}
              {isSelected && !permission.ok ? (
                <p className="text-sm text-parchment-300">{permission.reason}</p>
              ) : null}
              {reachable === null ? null : (
                <fieldset onKeyDown={onKeyDown} className="space-y-2">
                  <legend className="text-sm">
                    Walk {token.name} one cell (arrow keys or buttons):{" "}
                    {reachable.size === 0
                      ? "no cell within reach."
                      : `${reachable.size} cells within reach, highlighted on the map.`}
                  </legend>
                  <div className="grid max-w-xs grid-cols-3 gap-1">
                    {STEPS.map((delta, index) => (
                      <Button
                        key={delta.label}
                        size="sm"
                        variant="quiet"
                        className={`${index === 4 ? "col-start-3" : ""} ${
                          reachable.has(
                            `${token.position.column + delta.column}:${token.position.row + delta.row}`,
                          )
                            ? ""
                            : "opacity-50"
                        }`}
                        onClick={() => step(delta)}
                      >
                        {delta.label}
                      </Button>
                    ))}
                  </div>
                </fieldset>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
