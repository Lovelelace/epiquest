import { describe, expect, it } from "vitest";
import {
  createMapRequestSchema,
  MAX_MAP_IMAGE_SIDE,
  mapImageSchema,
  mapListSchema,
  savedMapSchema,
  updateMapRequestSchema,
} from "./maps.js";
import { MAX_GRID_SIZE } from "./table.js";

const CAMPAIGN_ID = "6f1c1b7e-3c1a-4d55-9f0e-1a2b3c4d5e6f";
const MAP_ID = "7a2d2c8f-4d2b-4e66-8a1f-2b3c4d5e6f70";
const IMAGE_ID = "8b3e3d9a-5e3c-4f77-9b2a-3c4d5e6f7081";

const savedMap = {
  id: MAP_ID,
  campaignId: CAMPAIGN_ID,
  name: "Goblin Cave",
  columns: 20,
  rows: 15,
  walls: [{ orientation: "vertical", column: 3, row: 2, door: { isOpen: false } }],
  backgroundImageId: IMAGE_ID,
  createdAt: "2026-12-16T10:00:00.000Z",
  updatedAt: "2026-12-16T10:05:00.000Z",
};

describe("savedMapSchema", () => {
  it("accepts a map with walls, a door and a background image", () => {
    expect(savedMapSchema.parse(savedMap)).toEqual(savedMap);
  });

  it("rejects a grid larger than the table allows", () => {
    expect(savedMapSchema.safeParse({ ...savedMap, columns: MAX_GRID_SIZE + 1 }).success).toBe(
      false,
    );
  });
});

describe("mapListSchema", () => {
  it("lists maps without their walls", () => {
    const [listed] = mapListSchema.parse({ maps: [savedMap] }).maps;
    expect(listed).not.toHaveProperty("walls");
    expect(listed?.name).toBe("Goblin Cave");
  });
});

describe("map requests", () => {
  it("creates a map from a trimmed name and a size", () => {
    expect(createMapRequestSchema.parse({ name: "  Crypt ", columns: 12, rows: 9 })).toEqual({
      name: "Crypt",
      columns: 12,
      rows: 9,
    });
    expect(createMapRequestSchema.safeParse({ name: " ", columns: 12, rows: 9 }).success).toBe(
      false,
    );
  });

  it("replaces walls and image, and rejects an image id that is not one", () => {
    const update = { name: "Crypt", columns: 12, rows: 9, walls: [], backgroundImageId: null };
    expect(updateMapRequestSchema.parse(update)).toEqual(update);
    const invalid = { ...update, backgroundImageId: "../../etc/passwd" };
    expect(updateMapRequestSchema.safeParse(invalid).success).toBe(false);
  });
});

describe("mapImageSchema", () => {
  const image = {
    id: IMAGE_ID,
    campaignId: CAMPAIGN_ID,
    width: 2000,
    height: 1500,
    byteSize: 412_000,
    createdAt: "2026-12-16T10:00:00.000Z",
  };

  it("accepts a stored image and rejects one wider than the limit", () => {
    expect(mapImageSchema.parse(image)).toEqual(image);
    expect(mapImageSchema.safeParse({ ...image, width: MAX_MAP_IMAGE_SIDE + 1 }).success).toBe(
      false,
    );
  });
});
