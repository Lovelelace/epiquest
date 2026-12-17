import { createHash } from "node:crypto";
import type { CampaignId, GridPosition, SavedMap, TableMap } from "@epiquest/schemas";

/** What the table needs from the map library: the maps it places (ARCH-14). */
export interface TableMaps {
  findMap(campaignId: CampaignId, mapId: string): Promise<SavedMap | null>;
}

export const TABLE_MAPS = Symbol("TABLE_MAPS");

/** Maps held in memory, for tests and tables without a library. */
export class InMemoryTableMaps implements TableMaps {
  constructor(private readonly maps: readonly SavedMap[] = []) {}

  findMap(campaignId: CampaignId, mapId: string): Promise<SavedMap | null> {
    const map = this.maps.find((map) => map.campaignId === campaignId && map.id === mapId);
    return Promise.resolve(map ?? null);
  }
}

/**
 * Names the background players may see: the image and the revealed cells. It changes when either
 * does, so the browser fetches the masked image again only then.
 */
export function backgroundVersion(
  map: TableMap,
  revealedCells: readonly GridPosition[],
): string | null {
  if (map.backgroundImageId === null) return null;
  const hash = createHash("sha256").update(`${map.backgroundImageId}:${map.columns}x${map.rows}`);
  for (const key of revealedCells.map((cell) => `${cell.column}:${cell.row}`).sort()) {
    hash.update(`|${key}`);
  }
  return hash.digest("hex").slice(0, 32);
}
