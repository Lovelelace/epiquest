import { wallKey, type CellSide } from "@epiquest/rules";
import type { GridPosition, TableMap as TableMapData, TokenKind } from "@epiquest/schemas";
import type { MouseEvent } from "react";
import { tokenInitials } from "../labels";

export interface MapToken {
  id: string;
  name: string;
  kind: TokenKind;
  position: GridPosition;
  /** GM view only: the token is not shown to players. */
  isHiddenFromPlayers?: boolean;
}

/** Shape and color per kind: the shape alone tells them apart without color (A11Y-13). */
const TOKEN_STYLES: Record<TokenKind, string> = {
  character: "rounded-full bg-sky-200 border-sky-900",
  creature: "rounded-none bg-rose-200 border-rose-900",
  object: "rounded-md bg-amber-100 border-amber-900 border-dashed",
};

/** What the GM view learns from a click on a cell. */
export interface CellActivation {
  isRevealed: boolean;
  /** Side of the cell nearest to the click, to place a wall. */
  side: CellSide;
}

/**
 * A wall's line, straddling the cell edge. Dark with a light outline: it stays visible on a
 * revealed cell as well as on opaque fog (A11Y-12).
 */
const WALL_STYLE = "pointer-events-none absolute z-10 bg-stone-900 shadow-[0_0_0_1px_#fbbf24]";

/**
 * Grid map, purely visual. Its text equivalent is the token table and the wall list
 * (A11Y-11): the grid is therefore hidden from assistive technologies.
 * `fog`: `opaque` for players (unrevealed cells are black), `translucent` for the GM.
 */
export function TableMap({
  map,
  revealedCells,
  tokens,
  fog,
  selectedTokenId = null,
  actingTokenId = null,
  fitsViewport = false,
  onCellActivate,
}: {
  map: TableMapData;
  revealedCells: readonly GridPosition[];
  tokens: readonly MapToken[];
  fog: "opaque" | "translucent";
  selectedTokenId?: string | null;
  /** Token whose turn it is in the combat: circled in amber, its name says so in the combat tab. */
  actingTokenId?: string | null;
  /** In the table layout: the map grows to the height of the screen, keeping square cells. */
  fitsViewport?: boolean;
  /** Mouse shortcut (GM view). Always backed by a keyboard control (A11Y-05). */
  onCellActivate?: (cell: GridPosition, activation: CellActivation) => void;
}) {
  const revealed = new Set(revealedCells.map(cellKey));
  const walls = new Set(map.walls.map(wallKey));
  const tokensByCell = new Map<string, MapToken[]>();
  for (const token of tokens) {
    const key = cellKey(token.position);
    tokensByCell.set(key, [...(tokensByCell.get(key) ?? []), token]);
  }
  const cells = Array.from({ length: map.columns * map.rows }, (_, index) => ({
    column: index % map.columns,
    row: Math.floor(index / map.columns),
  }));

  return (
    <figure
      className="w-full"
      style={
        fitsViewport
          ? {
              maxWidth: `calc((100dvh - var(--table-menu-height) - 9rem) * ${map.columns / map.rows})`,
            }
          : undefined
      }
    >
      <div
        aria-hidden="true"
        className={`grid w-full border border-slate-700 ${fitsViewport ? "" : "max-w-3xl"}`}
        style={{ gridTemplateColumns: `repeat(${map.columns}, minmax(0, 1fr))` }}
      >
        {cells.map((cell) => {
          const key = cellKey(cell);
          const isRevealed = revealed.has(key);
          return (
            <div
              key={key}
              data-testid={`cell-${key}`}
              data-revealed={isRevealed}
              onClick={
                onCellActivate === undefined
                  ? undefined
                  : (event) => onCellActivate(cell, { isRevealed, side: clickedSide(event) })
              }
              className={`relative flex aspect-square items-center justify-center border border-slate-300 ${fogClass(isRevealed, fog)} ${onCellActivate === undefined ? "" : "cursor-pointer"}`}
            >
              {walls.has(wallKey({ orientation: "vertical", ...cell })) ? (
                <span
                  data-testid={`wall-v-${key}`}
                  className={`${WALL_STYLE} inset-y-0 -left-[3px] w-1.5`}
                />
              ) : null}
              {walls.has(wallKey({ orientation: "horizontal", ...cell })) ? (
                <span
                  data-testid={`wall-h-${key}`}
                  className={`${WALL_STYLE} inset-x-0 -top-[3px] h-1.5`}
                />
              ) : null}
              {(tokensByCell.get(key) ?? []).map((token) => (
                <span
                  key={token.id}
                  title={token.name}
                  className={`flex h-4/5 w-4/5 items-center justify-center border-2 text-xs font-bold text-slate-900 ${TOKEN_STYLES[token.kind]} ${token.isHiddenFromPlayers === true ? "opacity-60 outline-2 outline-dotted outline-slate-900" : ""} ${token.id === selectedTokenId ? "ring-4 ring-violet-700" : ""} ${token.id === actingTokenId ? "ring-4 ring-amber-500 ring-offset-2" : ""}`}
                  data-acting={token.id === actingTokenId ? "true" : undefined}
                >
                  {tokenInitials(token.name)}
                </span>
              ))}
            </div>
          );
        })}
      </div>
      <figcaption className="mt-2 text-sm">
        Map &quot;{map.name}&quot;, {map.columns} columns by {map.rows} rows. The token table gives
        the details.
      </figcaption>
    </figure>
  );
}

/** Side of the cell nearest to a point, given as a fraction of its width and height. */
export function nearestSide(x: number, y: number): CellSide {
  const distances: [CellSide, number][] = [
    ["north", y],
    ["south", 1 - y],
    ["west", x],
    ["east", 1 - x],
  ];
  return distances.reduce((best, candidate) => (candidate[1] < best[1] ? candidate : best))[0];
}

function clickedSide(event: MouseEvent<HTMLDivElement>): CellSide {
  const box = event.currentTarget.getBoundingClientRect();
  if (box.width === 0 || box.height === 0) return "north";
  return nearestSide(
    (event.clientX - box.left) / box.width,
    (event.clientY - box.top) / box.height,
  );
}

function fogClass(isRevealed: boolean, fog: "opaque" | "translucent"): string {
  if (isRevealed) return "bg-emerald-50";
  return fog === "opaque"
    ? "bg-slate-800"
    : "bg-slate-300 bg-[repeating-linear-gradient(45deg,transparent,transparent_4px,rgba(15,23,42,0.15)_4px,rgba(15,23,42,0.15)_8px)]";
}

function cellKey(position: GridPosition): string {
  return `${position.column}-${position.row}`;
}
