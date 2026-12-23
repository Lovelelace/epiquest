import { MAX_MAP_IMAGE_SIDE } from "@epiquest/schemas";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { isSupportedImage, MASKED_MAX_SIDE, maskMapImage, prepareMapImage } from "./map-images.js";
import { pixel, solidImage } from "./test-images.js";

describe("isSupportedImage", () => {
  it("recognizes PNG, JPEG and WebP from their first bytes", async () => {
    for (const format of ["png", "jpeg", "webp"] as const) {
      expect(isSupportedImage(await solidImage(4, 4, format))).toBe(true);
    }
  });

  it("refuses a file whose content is not an image, whatever its name", () => {
    expect(isSupportedImage(Buffer.from("<svg onload=alert(1)>"))).toBe(false);
    expect(isSupportedImage(Buffer.from("GIF89a"))).toBe(false);
  });
});

describe("prepareMapImage", () => {
  it("re-encodes an image as WebP and gives its size and hash", async () => {
    const prepared = await prepareMapImage(await solidImage(40, 30, "jpeg"));
    expect(isSupportedImage(prepared.data)).toBe(true);
    expect(prepared.data.toString("latin1", 8, 12)).toBe("WEBP");
    expect(prepared).toMatchObject({ width: 40, height: 30, byteSize: prepared.data.length });
    expect(prepared.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it("refuses a file that only starts like an image", async () => {
    const fake = Buffer.concat([(await solidImage(4, 4)).subarray(0, 16), Buffer.alloc(64)]);
    await expect(prepareMapImage(fake)).rejects.toMatchObject({ code: "UNSUPPORTED_MAP_IMAGE" });
  });

  it("refuses an image wider than the limit", async () => {
    const wide = await solidImage(MAX_MAP_IMAGE_SIDE + 1, 1);
    await expect(prepareMapImage(wide)).rejects.toMatchObject({
      code: "MAP_IMAGE_DIMENSIONS_TOO_LARGE",
    });
  });
});

describe("maskMapImage", () => {
  it("paints the cells outside the revealed area like the fog, and keeps the others", async () => {
    const masked = await maskMapImage(
      await solidImage(20, 10),
      { columns: 2, rows: 1 },
      new Set(["0:0"]),
    );
    const seen = await pixel(masked, 5, 5);
    const hidden = await pixel(masked, 15, 5);
    expect(seen.r).toBeGreaterThan(150);
    expect(Math.max(hidden.r, hidden.g, hidden.b)).toBeLessThan(30);
  });

  it("gives players a copy no larger than a screen needs, with the same shape", async () => {
    const masked = await maskMapImage(
      await solidImage(MASKED_MAX_SIDE * 2, MASKED_MAX_SIDE),
      { columns: 4, rows: 2 },
      new Set(),
    );
    expect(await sharp(masked).metadata()).toMatchObject({
      width: MASKED_MAX_SIDE,
      height: MASKED_MAX_SIDE / 2,
    });
  });

  it("keeps at least one pixel on each side of a very thin picture", async () => {
    const masked = await maskMapImage(
      await solidImage(1, MASKED_MAX_SIDE * 3),
      { columns: 2, rows: 6 },
      new Set(),
    );
    expect(await sharp(masked).metadata()).toMatchObject({ width: 1, height: MASKED_MAX_SIDE });
  });
});
