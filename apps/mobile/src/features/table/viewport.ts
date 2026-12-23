/** What part of the map is on screen. Distances on the map are in cells. */
export interface Viewport {
  /** Point of the map at the top left corner. */
  x: number;
  y: number;
  /** Size of a cell on screen, in dp. */
  cell: number;
}

/** Of the map in cells, or of its frame on screen in dp. */
export interface Size {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

/** Closest zoom: a cell is as wide as two fingers. */
const MAX_CELL = 96;

const fitCell = (map: Size, frame: Size) =>
  Math.min(frame.width / map.width, frame.height / map.height);

/** The whole map, centered in its frame. */
export function wholeMap(map: Size, frame: Size): Viewport {
  return bounded({ x: 0, y: 0, cell: fitCell(map, frame) }, map, frame);
}

/** The same view moved by a distance on screen, without leaving the map. */
export function moveBy(view: Viewport, by: Point, map: Size, frame: Size): Viewport {
  return bounded(
    { ...view, x: view.x - by.x / view.cell, y: view.y - by.y / view.cell },
    map,
    frame,
  );
}

/** Zooms around a point of the screen: what is under it stays under it. */
export function zoomAt(
  view: Viewport,
  factor: number,
  at: Point,
  map: Size,
  frame: Size,
): Viewport {
  const smallest = fitCell(map, frame);
  const cell = Math.min(Math.max(view.cell * factor, smallest), Math.max(MAX_CELL, smallest));
  const x = view.x + at.x / view.cell - at.x / cell;
  const y = view.y + at.y / view.cell - at.y / cell;
  return bounded({ x, y, cell }, map, frame);
}

/** The cell under a point of the screen, or `null` beside the map. */
export function cellAt(
  view: Viewport,
  at: Point,
  map: Size,
): { column: number; row: number } | null {
  const column = Math.floor(view.x + at.x / view.cell);
  const row = Math.floor(view.y + at.y / view.cell);
  const isOnMap = column >= 0 && row >= 0 && column < map.width && row < map.height;
  return isOnMap ? { column, row } : null;
}

/** The item whose cell is the closest to a point of the screen, no further than `reach` dp. */
export function nearest<T extends { position: { column: number; row: number } }>(
  items: readonly T[],
  view: Viewport,
  at: Point,
  reach: number,
): T | null {
  let best: { item: T; distance: number } | null = null;
  for (const item of items) {
    const x = (item.position.column + 0.5 - view.x) * view.cell;
    const y = (item.position.row + 0.5 - view.y) * view.cell;
    const distance = Math.hypot(x - at.x, y - at.y);
    if (distance <= reach && (!best || distance < best.distance)) best = { item, distance };
  }
  return best?.item ?? null;
}

/** Puts a cell in the middle of the screen, close enough to recognize the tokens. */
export function centerOn(
  view: Viewport,
  position: { column: number; row: number },
  map: Size,
  frame: Size,
): Viewport {
  const cell = Math.max(view.cell, 40);
  const x = position.column + 0.5 - frame.width / cell / 2;
  const y = position.row + 0.5 - frame.height / cell / 2;
  return bounded({ x, y, cell }, map, frame);
}

function bounded({ x, y, cell }: Viewport, map: Size, frame: Size): Viewport {
  return {
    x: boundedStart(x, map.width, frame.width / cell),
    y: boundedStart(y, map.height, frame.height / cell),
    cell,
  };
}

/** Along one side: inside the map, or the map in the middle when it is smaller than the frame. */
function boundedStart(start: number, length: number, visible: number): number {
  if (visible >= length) return (length - visible) / 2;
  return Math.min(Math.max(start, 0), length - visible);
}

/** Middle of the fingers, and how far apart they are (0 with one finger). */
export interface Grip extends Point {
  spread: number;
  fingers: number;
}

export function gripOf(fingers: readonly Point[]): Grip | null {
  const [first, second] = fingers;
  if (!first) return null;
  if (!second) return { ...first, spread: 0, fingers: 1 };
  return {
    x: (first.x + second.x) / 2,
    y: (first.y + second.y) / 2,
    spread: Math.hypot(first.x - second.x, first.y - second.y),
    fingers: 2,
  };
}

/** Follows the fingers from one grip to the next: one drags the map, two also zoom it. */
export function follow(view: Viewport, from: Grip, to: Grip, map: Size, frame: Size): Viewport {
  // A finger was put down or lifted: the middle jumped, the map must not.
  if (from.fingers !== to.fingers) return view;
  const moved = moveBy(view, { x: to.x - from.x, y: to.y - from.y }, map, frame);
  if (from.spread === 0 || to.spread === 0) return moved;
  return zoomAt(moved, to.spread / from.spread, to, map, frame);
}
