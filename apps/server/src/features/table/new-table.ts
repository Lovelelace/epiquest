import type { CampaignId, TableState } from "@epiquest/schemas";

/** Size of a new campaign's map, until the maps feature lets the GM choose one. */
export const NEW_TABLE_COLUMNS = 20;
export const NEW_TABLE_ROWS = 15;

/**
 * The table a campaign starts with: an empty map under fog, no tokens. The GM then reveals,
 * builds walls and places tokens. TODO(#50): start from the map the GM picks.
 */
export function createNewTableState(campaignId: CampaignId): TableState {
  return {
    campaignId,
    revision: 0,
    map: {
      name: "New map",
      columns: NEW_TABLE_COLUMNS,
      rows: NEW_TABLE_ROWS,
      walls: [],
      sourceMapId: null,
      backgroundImageId: null,
    },
    tokens: [],
    revealedCells: [],
    fogMode: "manual",
    rolls: [],
    combat: null,
    chat: [],
    templates: [],
    handouts: [],
  };
}
