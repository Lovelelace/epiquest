import {
  tableStateSchema,
  type CampaignId,
  type GridPosition,
  type TableState,
} from "@epiquest/schemas";

/** Size of a new game's map, until the map editor exists. */
export const BLANK_MAP_COLUMNS = 20;
export const BLANK_MAP_ROWS = 15;

/**
 * The table of a game nobody has played yet: a blank grid, no token, no wall, the fog lifted
 * everywhere, an empty roll log.
 */
export function blankTableState(campaignId: CampaignId): TableState {
  const everyCell: GridPosition[] = Array.from(
    { length: BLANK_MAP_COLUMNS * BLANK_MAP_ROWS },
    (_, index) => ({
      column: index % BLANK_MAP_COLUMNS,
      row: Math.floor(index / BLANK_MAP_COLUMNS),
    }),
  );
  return tableStateSchema.parse({
    campaignId,
    revision: 0,
    map: { name: "Blank map", columns: BLANK_MAP_COLUMNS, rows: BLANK_MAP_ROWS, walls: [] },
    tokens: [],
    revealedCells: everyCell,
    rolls: [],
  });
}
