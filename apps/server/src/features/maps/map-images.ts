import { createHash } from "node:crypto";
import { MAX_MAP_IMAGE_SIDE } from "@epiquest/schemas";
import sharp from "sharp";
import { MapException } from "./map-errors.js";

export interface PreparedMapImage {
  data: Buffer;
  width: number;
  height: number;
  byteSize: number;
  sha256: string;
}

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG = [0xff, 0xd8, 0xff];

/** PNG, JPEG or WebP, told by the first bytes and never by the name (SEC-16). */
export function isSupportedImage(file: Buffer): boolean {
  const startsWith = (bytes: number[]) => bytes.every((byte, index) => file[index] === byte);
  const isWebp =
    file.toString("latin1", 0, 4) === "RIFF" && file.toString("latin1", 8, 12) === "WEBP";
  return startsWith(PNG) || startsWith(JPEG) || isWebp;
}

const decode = (file: Buffer) =>
  sharp(file, { limitInputPixels: MAX_MAP_IMAGE_SIDE * MAX_MAP_IMAGE_SIDE, failOn: "error" });

/**
 * Checks an uploaded file and re-encodes it as WebP: metadata (a photo's location) is dropped
 * and a file that only pretends to be an image fails to decode (ADR 0007).
 */
export async function prepareMapImage(file: Buffer): Promise<PreparedMapImage> {
  if (!isSupportedImage(file)) throw new MapException("UNSUPPORTED_MAP_IMAGE");
  const { width, height } = await decode(file)
    .metadata()
    .catch(() => {
      throw new MapException("UNSUPPORTED_MAP_IMAGE");
    });
  if (width > MAX_MAP_IMAGE_SIDE || height > MAX_MAP_IMAGE_SIDE) {
    throw new MapException("MAP_IMAGE_DIMENSIONS_TOO_LARGE");
  }
  const { data, info } = await decode(file)
    .rotate()
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true })
    .catch(() => {
      throw new MapException("UNSUPPORTED_MAP_IMAGE");
    });
  return {
    data,
    width: info.width,
    height: info.height,
    byteSize: data.length,
    sha256: createHash("sha256").update(data).digest("hex"),
  };
}

/** Fog color of the player view (`--color-tavern-night` of the web app). */
const FOG = { r: 0x0a, g: 0x07, b: 0x04 };

/** Players' copy is at most this wide or tall: enough for a screen, and much faster to make. */
export const MASKED_MAX_SIDE = 2048;

/**
 * The image as players may see it: every cell outside `revealed` painted like the fog. The mask
 * is drawn one pixel per cell, then stretched over the image without smoothing.
 */
export async function maskMapImage(
  image: Buffer,
  grid: { columns: number; rows: number },
  revealed: ReadonlySet<string>,
): Promise<Buffer> {
  const original = await sharp(image).metadata();
  const scale = Math.min(1, MASKED_MAX_SIDE / Math.max(original.width, original.height));
  const width = Math.max(1, Math.round(original.width * scale));
  const height = Math.max(1, Math.round(original.height * scale));
  const mask = Buffer.alloc(grid.columns * grid.rows * 4);
  for (let row = 0; row < grid.rows; row += 1) {
    for (let column = 0; column < grid.columns; column += 1) {
      if (revealed.has(`${column}:${row}`)) continue;
      const offset = (row * grid.columns + column) * 4;
      mask[offset] = FOG.r;
      mask[offset + 1] = FOG.g;
      mask[offset + 2] = FOG.b;
      mask[offset + 3] = 255;
    }
  }
  const overlay = await sharp(mask, {
    raw: { width: grid.columns, height: grid.rows, channels: 4 },
  })
    .resize(width, height, { kernel: "nearest", fit: "fill" })
    .raw()
    .toBuffer();
  // Made again on every fog change: smaller and encoded faster (docs/measurements/map-images.md).
  return sharp(image)
    .resize(width, height, { fit: "fill" })
    .composite([{ input: overlay, raw: { width, height, channels: 4 } }])
    .webp({ quality: 75, effort: 1 })
    .toBuffer();
}
