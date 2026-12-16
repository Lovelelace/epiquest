import { z } from "zod";
import { campaignIdSchema, MAX_WALLS, tableMapSchema, wallSchema } from "./table.js";

/** Map library and background images (ADR 0007), for the GM of the campaign only. */

/** Maps a campaign can keep. */
export const MAX_MAPS_PER_CAMPAIGN = 50;
/** Images a campaign can keep. */
export const MAX_MAP_IMAGES_PER_CAMPAIGN = 20;
/** Largest file received. */
export const MAX_MAP_IMAGE_BYTES = 10 * 1024 * 1024;
/** Largest side of a decoded image, in pixels. */
export const MAX_MAP_IMAGE_SIDE = 8192;
/** Accepted formats, recognized from the file's content by the server (SEC-16). */
export const MAP_IMAGE_MEDIA_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
/** Multipart field that carries the file. */
export const MAP_IMAGE_FIELD = "image";

export const mapIdSchema = z.uuid();
export const mapImageIdSchema = z.uuid();

const timestampSchema = z.iso.datetime({ offset: true });

/** A map of the library: the prepared version, copied onto the table when placed. */
export const savedMapSchema = z.object({
  id: mapIdSchema,
  campaignId: campaignIdSchema,
  name: tableMapSchema.shape.name,
  columns: tableMapSchema.shape.columns,
  rows: tableMapSchema.shape.rows,
  walls: z.array(wallSchema).max(MAX_WALLS),
  backgroundImageId: mapImageIdSchema.nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

/** A map in the library list, without its walls. */
export const mapSummarySchema = savedMapSchema.omit({ walls: true });

export const mapListSchema = z.object({
  maps: z.array(mapSummarySchema).max(MAX_MAPS_PER_CAMPAIGN),
});

/** A new map starts empty: no walls, no image. */
export const createMapRequestSchema = z.object({
  name: tableMapSchema.shape.name,
  columns: tableMapSchema.shape.columns,
  rows: tableMapSchema.shape.rows,
});

/** Replaces the whole map. */
export const updateMapRequestSchema = createMapRequestSchema.extend({
  walls: z.array(wallSchema).max(MAX_WALLS),
  backgroundImageId: mapImageIdSchema.nullable(),
});

/** A stored image: always WebP once received, whatever was sent. */
export const mapImageSchema = z.object({
  id: mapImageIdSchema,
  campaignId: campaignIdSchema,
  width: z.int().min(1).max(MAX_MAP_IMAGE_SIDE),
  height: z.int().min(1).max(MAX_MAP_IMAGE_SIDE),
  byteSize: z.int().min(1),
  createdAt: timestampSchema,
});

export const mapImageListSchema = z.object({
  images: z.array(mapImageSchema).max(MAX_MAP_IMAGES_PER_CAMPAIGN),
});

/** Error codes of the map routes (CODE-16). */
export const mapErrorCodeSchema = z.enum([
  "MAP_NOT_FOUND",
  "TOO_MANY_MAPS",
  "WALL_OUTSIDE_MAP",
  "MAP_IMAGE_NOT_FOUND",
  "MAP_IMAGE_IN_USE",
  "TOO_MANY_MAP_IMAGES",
  "MAP_IMAGE_TOO_LARGE",
  "MAP_IMAGE_DIMENSIONS_TOO_LARGE",
  "UNSUPPORTED_MAP_IMAGE",
]);

export type MapId = z.infer<typeof mapIdSchema>;
export type MapImageId = z.infer<typeof mapImageIdSchema>;
export type SavedMap = z.infer<typeof savedMapSchema>;
export type MapSummary = z.infer<typeof mapSummarySchema>;
export type MapList = z.infer<typeof mapListSchema>;
export type CreateMapRequest = z.infer<typeof createMapRequestSchema>;
export type UpdateMapRequest = z.infer<typeof updateMapRequestSchema>;
export type MapImage = z.infer<typeof mapImageSchema>;
export type MapImageList = z.infer<typeof mapImageListSchema>;
export type MapErrorCode = z.infer<typeof mapErrorCodeSchema>;
