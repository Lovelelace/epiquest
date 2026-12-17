import { schema, type SrdDatabase } from "@epiquest/db";
import {
  wallSchema,
  type CampaignId,
  type CreateMapRequest,
  type MapImage,
  type MapSummary,
  type SavedMap,
  type UpdateMapRequest,
} from "@epiquest/schemas";
import { and, count, desc, eq } from "drizzle-orm";
import { z } from "zod";
import type { PreparedMapImage } from "./map-images.js";

/** Where the maps and their images are kept (ADR 0007). */
export interface MapRepository {
  listMaps(campaignId: CampaignId): Promise<MapSummary[]>;
  countMaps(campaignId: CampaignId): Promise<number>;
  findMap(campaignId: CampaignId, mapId: string): Promise<SavedMap | null>;
  createMap(campaignId: CampaignId, request: CreateMapRequest): Promise<SavedMap>;
  updateMap(campaignId: CampaignId, mapId: string, map: UpdateMapRequest): Promise<SavedMap | null>;
  removeMap(campaignId: CampaignId, mapId: string): Promise<boolean>;
  listImages(campaignId: CampaignId): Promise<MapImage[]>;
  countImages(campaignId: CampaignId): Promise<number>;
  findImage(campaignId: CampaignId, imageId: string): Promise<MapImage | null>;
  imageData(campaignId: CampaignId, imageId: string): Promise<Buffer | null>;
  createImage(campaignId: CampaignId, image: PreparedMapImage): Promise<MapImage>;
  isImageUsed(imageId: string): Promise<boolean>;
  removeImage(campaignId: CampaignId, imageId: string): Promise<boolean>;
  removeCampaign(campaignId: CampaignId): Promise<void>;
}

export const MAP_REPOSITORY = Symbol("MAP_REPOSITORY");

const { maps, mapImages } = schema;
const wallsSchema = z.array(wallSchema);

const summaryColumns = {
  id: maps.id,
  campaignId: maps.campaignId,
  name: maps.name,
  columns: maps.columns,
  rows: maps.rows,
  backgroundImageId: maps.backgroundImageId,
  createdAt: maps.createdAt,
  updatedAt: maps.updatedAt,
};

const imageColumns = {
  id: mapImages.id,
  campaignId: mapImages.campaignId,
  width: mapImages.width,
  height: mapImages.height,
  byteSize: mapImages.byteSize,
  createdAt: mapImages.createdAt,
};

const isoCreated = <Row extends { createdAt: Date }>(row: Row) => ({
  ...row,
  createdAt: row.createdAt.toISOString(),
});
const isoDates = <Row extends { createdAt: Date; updatedAt: Date }>(row: Row) => ({
  ...isoCreated(row),
  updatedAt: row.updatedAt.toISOString(),
});

/** The `maps` and `map_images` tables. */
export class DrizzleMapRepository implements MapRepository {
  constructor(private readonly db: SrdDatabase) {}

  async listMaps(campaignId: CampaignId): Promise<MapSummary[]> {
    const rows = await this.db
      .select(summaryColumns)
      .from(maps)
      .where(eq(maps.campaignId, campaignId))
      .orderBy(desc(maps.updatedAt));
    return rows.map(isoDates);
  }

  async countMaps(campaignId: CampaignId): Promise<number> {
    const [row] = await this.db
      .select({ total: count() })
      .from(maps)
      .where(eq(maps.campaignId, campaignId));
    return row?.total ?? 0;
  }

  async findMap(campaignId: CampaignId, mapId: string): Promise<SavedMap | null> {
    const [row] = await this.db
      .select({ ...summaryColumns, walls: maps.walls })
      .from(maps)
      .where(and(eq(maps.campaignId, campaignId), eq(maps.id, mapId)));
    return row === undefined ? null : toSavedMap(row);
  }

  async createMap(campaignId: CampaignId, request: CreateMapRequest): Promise<SavedMap> {
    const [row] = await this.db
      .insert(maps)
      .values({ campaignId, ...request, walls: [] })
      .returning({ ...summaryColumns, walls: maps.walls });
    return toSavedMap(row!);
  }

  async updateMap(
    campaignId: CampaignId,
    mapId: string,
    map: UpdateMapRequest,
  ): Promise<SavedMap | null> {
    const [row] = await this.db
      .update(maps)
      .set({ ...map, updatedAt: new Date() })
      .where(and(eq(maps.campaignId, campaignId), eq(maps.id, mapId)))
      .returning({ ...summaryColumns, walls: maps.walls });
    return row === undefined ? null : toSavedMap(row);
  }

  async removeMap(campaignId: CampaignId, mapId: string): Promise<boolean> {
    const removed = await this.db
      .delete(maps)
      .where(and(eq(maps.campaignId, campaignId), eq(maps.id, mapId)))
      .returning({ id: maps.id });
    return removed.length > 0;
  }

  async listImages(campaignId: CampaignId): Promise<MapImage[]> {
    const rows = await this.db
      .select(imageColumns)
      .from(mapImages)
      .where(eq(mapImages.campaignId, campaignId))
      .orderBy(desc(mapImages.createdAt));
    return rows.map(isoCreated);
  }

  async countImages(campaignId: CampaignId): Promise<number> {
    const [row] = await this.db
      .select({ total: count() })
      .from(mapImages)
      .where(eq(mapImages.campaignId, campaignId));
    return row?.total ?? 0;
  }

  async findImage(campaignId: CampaignId, imageId: string): Promise<MapImage | null> {
    const [row] = await this.db
      .select(imageColumns)
      .from(mapImages)
      .where(and(eq(mapImages.campaignId, campaignId), eq(mapImages.id, imageId)));
    return row === undefined ? null : isoCreated(row);
  }

  async imageData(campaignId: CampaignId, imageId: string): Promise<Buffer | null> {
    const [row] = await this.db
      .select({ data: mapImages.data })
      .from(mapImages)
      .where(and(eq(mapImages.campaignId, campaignId), eq(mapImages.id, imageId)));
    return row?.data ?? null;
  }

  async createImage(campaignId: CampaignId, image: PreparedMapImage): Promise<MapImage> {
    const [row] = await this.db
      .insert(mapImages)
      .values({ campaignId, ...image })
      .returning(imageColumns);
    return isoCreated(row!);
  }

  async isImageUsed(imageId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ total: count() })
      .from(maps)
      .where(eq(maps.backgroundImageId, imageId));
    return (row?.total ?? 0) > 0;
  }

  async removeImage(campaignId: CampaignId, imageId: string): Promise<boolean> {
    const removed = await this.db
      .delete(mapImages)
      .where(and(eq(mapImages.campaignId, campaignId), eq(mapImages.id, imageId)))
      .returning({ id: mapImages.id });
    return removed.length > 0;
  }

  async removeCampaign(campaignId: CampaignId): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.delete(maps).where(eq(maps.campaignId, campaignId));
      await tx.delete(mapImages).where(eq(mapImages.campaignId, campaignId));
    });
  }
}

function toSavedMap(row: {
  id: string;
  campaignId: string;
  name: string;
  columns: number;
  rows: number;
  walls: unknown;
  backgroundImageId: string | null;
  createdAt: Date;
  updatedAt: Date;
}): SavedMap {
  return { ...isoDates(row), walls: wallsSchema.parse(row.walls) };
}
