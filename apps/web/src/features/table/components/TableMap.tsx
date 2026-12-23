"use client";

import { wallKey, type CellSide } from "@epiquest/rules";
import type {
  GridPosition,
  TableMap as TableMapData,
  TablePing,
  TokenKind,
  Wall,
} from "@epiquest/schemas";
import { useState, type DragEvent, type MouseEvent } from "react";
import { tokenInitials } from "../labels";
import { cellsOf, type MapArea } from "../areas";
import type { Ruler } from "../ruler";

export interface MapToken {
  id: string;
  name: string;
  kind: TokenKind;
  position: GridPosition;
  /** GM view only: the token is not shown to players. */
  isHiddenFromPlayers?: boolean;
  /** Conditions: a badge on the token gives their number; its title, their names. */
  conditions?: readonly string[];
  /**
   * Share of hit points left, from 0 to 1, drawn as a bar under the token; at 0 the token is
   * greyed and crossed out. `null` or absent: no bar (objects, unknown health).
   */
  vitality?: number | null;
  /** Player view: the GM gave this token to the viewer. A star marks it. */
  isMine?: boolean;
}

/** Shape and color per kind: the shape alone tells them apart without color (A11Y-13). */
const TOKEN_STYLES: Record<TokenKind, string> = {
  character: "rounded-full bg-token-character border-token-character-edge",
  creature: "rounded-none bg-token-creature border-token-creature-edge",
  object: "rounded-md bg-token-object border-token-object-edge border-dashed",
};

/** Type of the data a dragged token carries. */
const TOKEN_MIME = "application/x-epiquest-token";

/** What the GM view learns from a click on a cell. */
export interface CellActivation {
  isRevealed: boolean;
  /** Side of the cell nearest to the click, to place a wall. */
  side: CellSide;
  /** Shift was held: a ping rather than the tool's action. */
  isShift: boolean;
}

/**
 * A wall's line, straddling the cell edge. Dark with a light outline: it stays visible on a
 * revealed cell as well as on opaque fog (A11Y-12). A door is shorter and thicker: gold and
 * filled when closed, hollow and dashed when open, so its shape tells it apart (A11Y-13).
 */
const EDGE_STYLE = "pointer-events-none absolute z-10";
const WALL_STYLE = "bg-ink shadow-[0_0_0_1px_var(--color-gold-400)]";
const CLOSED_DOOR_STYLE = "border-2 border-ink bg-gold-500";
const OPEN_DOOR_STYLE = "border-2 border-dashed border-ink bg-parchment-50/70";
const EDGE_PLACEMENT = {
  vertical: { wall: "inset-y-0 -left-[3px] w-1.5", door: "inset-y-[20%] -left-[5px] w-2.5" },
  horizontal: { wall: "inset-x-0 -top-[3px] h-1.5", door: "inset-x-[20%] -top-[5px] h-2.5" },
} as const;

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
  ruler = null,
  areas = [],
  pings = [],
  fitsViewport = false,
  reachable,
  backgroundUrl = null,
  onCellActivate,
  onTokenDrop,
}: {
  map: Pick<TableMapData, "name" | "columns" | "rows" | "walls">;
  revealedCells: readonly GridPosition[];
  tokens: readonly MapToken[];
  fog: "opaque" | "translucent";
  selectedTokenId?: string | null;
  /** Token whose turn it is in the combat: circled in gold, its name says so in the combat tab. */
  actingTokenId?: string | null;
  /** Measure drawn over the map: a line between the centers of its cells. */
  ruler?: Ruler;
  /** Areas of effect: their cells are tinted, their name written at their origin. */
  areas?: readonly MapArea[];
  /** Cells someone points at: a pulsing ring with their name, for a few seconds. */
  pings?: readonly TablePing[];
  /** In the table layout: the map grows to the height of the screen, keeping square cells. */
  fitsViewport?: boolean;
  /**
   * Cells the selected token can walk to, keyed `column:row` (`cellKey` of the rules): outlined.
   * The "My tokens" panel says the same in words (A11Y-11).
   */
  reachable?: ReadonlyMap<string, number> | undefined;
  /** Image stretched over the whole grid; players get it already masked by the server. */
  backgroundUrl?: string | null;
  /** Mouse shortcut (GM view). Always backed by a keyboard control (A11Y-05). */
  onCellActivate?: (cell: GridPosition, activation: CellActivation) => void;
  /**
   * Mouse shortcut (GM view): tokens can be dragged onto another cell. The keyboard does the same
   * with the move controls (A11Y-05).
   */
  onTokenDrop?: (tokenId: string, cell: GridPosition) => void;
}) {
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const canDrag = onTokenDrop !== undefined;

  function onDrop(event: DragEvent<HTMLDivElement>, cell: GridPosition): void {
    const tokenId = event.dataTransfer.getData(TOKEN_MIME);
    setDropTarget(null);
    if (tokenId === "" || onTokenDrop === undefined) return;
    event.preventDefault();
    onTokenDrop(tokenId, cell);
  }
  const revealed = new Set(revealedCells.map(cellKey));
  const walls = new Map(map.walls.map((wall) => [wallKey(wall), wall]));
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
      className="mx-auto w-full"
      style={
        fitsViewport
          ? {
              maxWidth: `calc((100dvh - var(--table-menu-height) - 9rem) * ${map.columns / map.rows})`,
            }
          : undefined
      }
    >
      <div aria-hidden="true" className={`relative w-full ${fitsViewport ? "" : "max-w-3xl"}`}>
        <div
          className="grid w-full border-2 border-tavern-500 bg-no-repeat shadow-[0_8px_30px_rgb(0_0_0/0.5)]"
          data-testid="map-grid"
          style={{
            gridTemplateColumns: `repeat(${map.columns}, minmax(0, 1fr))`,
            ...(backgroundUrl === null
              ? {}
              : { backgroundImage: `url("${backgroundUrl}")`, backgroundSize: "100% 100%" }),
          }}
        >
          {cells.map((cell) => {
            const key = cellKey(cell);
            const isRevealed = revealed.has(key);
            const isReachable = reachable?.has(`${cell.column}:${cell.row}`) === true;
            return (
              <div
                key={key}
                data-testid={`cell-${key}`}
                data-revealed={isRevealed}
                data-drop-target={dropTarget === key ? "true" : undefined}
                data-reachable={isReachable ? "true" : undefined}
                onDragOver={
                  canDrag
                    ? (event) => {
                        if (!event.dataTransfer.types.includes(TOKEN_MIME)) return;
                        event.preventDefault();
                        event.dataTransfer.dropEffect = "move";
                        if (dropTarget !== key) setDropTarget(key);
                      }
                    : undefined
                }
                onDragLeave={canDrag ? () => setDropTarget(null) : undefined}
                onDrop={canDrag ? (event) => onDrop(event, cell) : undefined}
                onClick={
                  onCellActivate === undefined
                    ? undefined
                    : (event) =>
                        onCellActivate(cell, {
                          isRevealed,
                          side: clickedSide(event),
                          isShift: event.shiftKey,
                        })
                }
                className={`relative flex aspect-square items-center justify-center border border-map-line/60 ${fogClass(isRevealed, fog, backgroundUrl !== null)} ${onCellActivate === undefined ? "" : "cursor-pointer"} ${dropTarget === key ? "outline-4 -outline-offset-4 outline-ember-400" : ""}`}
              >
                {isReachable ? (
                  <span className="pointer-events-none absolute inset-0.5 rounded-sm border-2 border-dashed border-gold-500 bg-gold-300/35" />
                ) : null}
                <WallMark wall={walls.get(wallKey({ orientation: "vertical", ...cell }))} />
                <WallMark wall={walls.get(wallKey({ orientation: "horizontal", ...cell }))} />
                {(tokensByCell.get(key) ?? []).map((token) => (
                  <span
                    key={token.id}
                    title={
                      token.conditions !== undefined && token.conditions.length > 0
                        ? `${token.name} (${token.conditions.join(", ")})`
                        : token.name
                    }
                    data-testid={`token-${token.id}`}
                    draggable={canDrag}
                    onDragStart={
                      canDrag
                        ? (event) => {
                            event.dataTransfer.setData(TOKEN_MIME, token.id);
                            event.dataTransfer.effectAllowed = "move";
                          }
                        : undefined
                    }
                    onDragEnd={canDrag ? () => setDropTarget(null) : undefined}
                    className={`relative flex h-4/5 w-4/5 items-center justify-center border-2 ${canDrag ? "cursor-grab active:cursor-grabbing" : ""} text-xs font-bold text-ink ${TOKEN_STYLES[token.kind]} ${token.vitality === 0 ? "grayscale" : ""} ${token.isHiddenFromPlayers === true ? "opacity-60 outline-2 outline-dotted outline-ink" : ""} ${token.id === selectedTokenId ? "ring-4 ring-ember-400" : ""} ${token.id === actingTokenId ? "ring-4 ring-gold-400 ring-offset-2 ring-offset-tavern-950" : ""}`}
                    data-acting={token.id === actingTokenId ? "true" : undefined}
                    data-mine={token.isMine === true ? "true" : undefined}
                  >
                    {tokenInitials(token.name)}
                    {token.isMine === true ? (
                      <span className="absolute -top-1.5 -left-1.5 text-sm leading-none text-gold-500 [text-shadow:0_0_2px_var(--color-ink)]">
                        ★
                      </span>
                    ) : null}
                    {token.vitality === undefined || token.vitality === null ? null : (
                      <HealthBar tokenId={token.id} vitality={token.vitality} />
                    )}
                    {token.conditions !== undefined && token.conditions.length > 0 ? (
                      <span
                        data-testid={`conditions-${token.id}`}
                        title={token.conditions.join(", ")}
                        className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full border border-ink bg-gold-300 px-0.5 text-[0.6rem] leading-none"
                      >
                        {token.conditions.length}
                      </span>
                    ) : null}
                  </span>
                ))}
              </div>
            );
          })}
        </div>
        {areas.length === 0 ? null : (
          <AreaLayer areas={areas} columns={map.columns} rows={map.rows} />
        )}
        {pings.map((ping) => (
          <span
            key={ping.id}
            data-testid={`ping-${ping.id}`}
            className="pointer-events-none absolute flex items-center justify-center"
            style={{
              left: `${(ping.position.column / map.columns) * 100}%`,
              top: `${(ping.position.row / map.rows) * 100}%`,
              width: `${100 / map.columns}%`,
              height: `${100 / map.rows}%`,
            }}
          >
            <span className="absolute h-full w-full animate-ping rounded-full border-4 border-gold-400 motion-reduce:animate-none" />
            <span className="absolute h-3/5 w-3/5 rounded-full border-4 border-gold-500" />
            <span className="absolute -top-5 rounded bg-tavern-night px-1 text-xs whitespace-nowrap text-gold-300">
              {ping.author.name}
            </span>
          </span>
        ))}
        {ruler === null ? null : <RulerLine ruler={ruler} columns={map.columns} rows={map.rows} />}
      </div>
      <figcaption className="mt-2 text-sm text-parchment-300">
        Map &quot;{map.name}&quot;, {map.columns} columns by {map.rows} rows. The token table gives
        the details.
      </figcaption>
    </figure>
  );
}

/** The wall or door drawn on the left (vertical) or top (horizontal) edge of its cell. */
function WallMark({ wall }: { wall: Wall | undefined }) {
  if (wall === undefined) return null;
  const placement = EDGE_PLACEMENT[wall.orientation];
  const door = wall.door === undefined ? undefined : wall.door.isOpen ? "open" : "closed";
  const style =
    door === undefined
      ? `${WALL_STYLE} ${placement.wall}`
      : `${door === "open" ? OPEN_DOOR_STYLE : CLOSED_DOOR_STYLE} ${placement.door}`;
  return (
    <span
      data-testid={`wall-${wall.orientation === "vertical" ? "v" : "h"}-${wall.column}-${wall.row}`}
      data-door={door}
      className={`${EDGE_STYLE} ${style}`}
    />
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

/** Over a background image, revealed cells let it show and the GM's fog only darkens it. */
function fogClass(
  isRevealed: boolean,
  fog: "opaque" | "translucent",
  hasBackground: boolean,
): string {
  if (isRevealed) return hasBackground ? "bg-transparent" : "bg-map-revealed";
  if (fog === "opaque") return "bg-tavern-night";
  const hatching =
    "bg-[repeating-linear-gradient(45deg,transparent,transparent_4px,rgb(0_0_0/0.18)_4px,rgb(0_0_0/0.18)_8px)]";
  return `${hasBackground ? "bg-tavern-night/40" : "bg-map-fog-gm"} ${hatching}`;
}

function cellKey(position: GridPosition): string {
  return `${position.column}-${position.row}`;
}

/** Hit points left under a token; a cross over a token at 0 (down or defeated). */
function HealthBar({ tokenId, vitality }: { tokenId: string; vitality: number }) {
  const share = Math.max(0, Math.min(1, vitality));
  if (share === 0) {
    return (
      <span
        data-testid={`down-${tokenId}`}
        className="absolute inset-0 flex items-center justify-center bg-parchment-50/70 text-3xl leading-none font-black text-danger-600"
      >
        ✕
      </span>
    );
  }
  const color = share > 0.5 ? "bg-health-high" : share > 0.25 ? "bg-health-mid" : "bg-health-low";
  return (
    <span className="absolute -bottom-2 left-0 h-1.5 w-full overflow-hidden rounded-sm border border-ink bg-parchment-50">
      <span
        data-testid={`health-${tokenId}`}
        className={`block h-full ${color}`}
        style={{ width: `${Math.round(share * 100)}%` }}
      />
    </span>
  );
}

/** Areas take these colors in turn (the `--color-area-*` theme tokens). */
const AREA_COLORS = [1, 2, 3, 4, 5].map((index) => `var(--color-area-${index})`);

/** Areas of effect, in grid units: tinted cells and the area's name at its origin. */
function AreaLayer({
  areas,
  columns,
  rows,
}: {
  areas: readonly MapArea[];
  columns: number;
  rows: number;
}) {
  return (
    <svg
      data-testid="areas"
      // Multiply: the cells and the tokens under the area keep their contrast, only tinted.
      className="pointer-events-none absolute inset-0 h-full w-full mix-blend-multiply"
      viewBox={`0 0 ${columns} ${rows}`}
      preserveAspectRatio="none"
    >
      {areas.map((area, index) => {
        const color = AREA_COLORS[index % AREA_COLORS.length]!;
        return (
          <g key={area.id} data-testid={`area-${area.id}`}>
            {cellsOf(area, { columns, rows }).map((cell) => (
              <rect
                key={`${cell.column}-${cell.row}`}
                x={cell.column + 0.04}
                y={cell.row + 0.04}
                width={0.92}
                height={0.92}
                fill={color}
                fillOpacity={0.35}
                stroke={color}
                strokeWidth={0.04}
                strokeDasharray={area.isHidden === true ? "0.15 0.1" : undefined}
              />
            ))}
            <circle
              cx={area.origin.column + 0.5}
              cy={area.origin.row + 0.5}
              r={0.12}
              fill={color}
              stroke="var(--color-ink)"
              strokeWidth={0.03}
            />
          </g>
        );
      })}
    </svg>
  );
}

/** The measure's line, in grid units: the SVG is stretched over the grid. */
function RulerLine({
  ruler,
  columns,
  rows,
}: {
  ruler: NonNullable<Ruler>;
  columns: number;
  rows: number;
}) {
  const from = { x: ruler.from.column + 0.5, y: ruler.from.row + 0.5 };
  const to = ruler.to === null ? from : { x: ruler.to.column + 0.5, y: ruler.to.row + 0.5 };
  return (
    <svg
      data-testid="ruler"
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox={`0 0 ${columns} ${rows}`}
      preserveAspectRatio="none"
    >
      <line
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
        stroke="var(--color-ink)"
        strokeWidth={0.16}
        strokeLinecap="round"
      />
      <line
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
        stroke="var(--color-gold-400)"
        strokeWidth={0.08}
        strokeDasharray="0.25 0.15"
        strokeLinecap="round"
      />
      {[from, to].map((point, index) => (
        <circle
          key={index}
          cx={point.x}
          cy={point.y}
          r={0.18}
          fill="var(--color-gold-400)"
          stroke="var(--color-ink)"
          strokeWidth={0.05}
        />
      ))}
    </svg>
  );
}
