import { isInteriorWall, wallKey } from "@epiquest/rules";
import type { SavedMap, UpdateMapRequest, Wall, WallEdge } from "@epiquest/schemas";

/** The map being edited: what `PUT /maps/:id` receives. */
export type MapDraft = UpdateMapRequest;

export function draftOf(map: SavedMap): MapDraft {
  return {
    name: map.name,
    columns: map.columns,
    rows: map.rows,
    walls: map.walls,
    backgroundImageId: map.backgroundImageId,
  };
}

export function isSameDraft(first: MapDraft, second: MapDraft): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}

export function wallAt(draft: MapDraft, edge: WallEdge): Wall | undefined {
  return draft.walls.find((wall) => wallKey(wall) === wallKey(edge));
}

const edgeOf = (wall: WallEdge): WallEdge => ({
  orientation: wall.orientation,
  column: wall.column,
  row: wall.row,
});

/** Puts walls (or closed doors) on edges, replacing what was there. */
export function placeEdges(draft: MapDraft, edges: readonly WallEdge[], isDoor: boolean): MapDraft {
  const changed = new Set(edges.map(wallKey));
  const kept = draft.walls.filter((wall) => !changed.has(wallKey(wall)));
  const placed = edges.map((edge) =>
    isDoor ? { ...edgeOf(edge), door: { isOpen: false } } : edgeOf(edge),
  );
  return { ...draft, walls: [...kept, ...placed] };
}

export function removeEdges(draft: MapDraft, edges: readonly WallEdge[]): MapDraft {
  const removed = new Set(edges.map(wallKey));
  return { ...draft, walls: draft.walls.filter((wall) => !removed.has(wallKey(wall))) };
}

export function setDoorOpen(draft: MapDraft, edge: WallEdge, isOpen: boolean): MapDraft {
  const key = wallKey(edge);
  return {
    ...draft,
    walls: draft.walls.map((wall) =>
      wallKey(wall) === key && wall.door !== undefined ? { ...wall, door: { isOpen } } : wall,
    ),
  };
}

/** New size; the walls that end up outside the grid or on its border are dropped. */
export function resize(draft: MapDraft, columns: number, rows: number): MapDraft {
  const size = { columns, rows };
  return {
    ...draft,
    columns,
    rows,
    walls: draft.walls.filter((wall) => isInteriorWall(wall, size)),
  };
}

/** Rows that keep the cells square over an image of this shape. */
export function rowsForImage(columns: number, image: { width: number; height: number }): number {
  return Math.max(1, Math.round((columns * image.height) / image.width));
}

/** Every cell of the rectangle between two corners, given in any order. */
export function rectangle(
  first: { column: number; row: number },
  second: { column: number; row: number },
): { column: number; row: number }[] {
  const cells: { column: number; row: number }[] = [];
  for (
    let row = Math.min(first.row, second.row);
    row <= Math.max(first.row, second.row);
    row += 1
  ) {
    for (
      let column = Math.min(first.column, second.column);
      column <= Math.max(first.column, second.column);
      column += 1
    ) {
      cells.push({ column, row });
    }
  }
  return cells;
}
