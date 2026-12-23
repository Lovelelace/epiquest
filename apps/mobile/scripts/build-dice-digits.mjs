/**
 * Builds the shapes of the numbers engraved on the 3D dice, from the Inter font (SIL Open Font
 * License): `pnpm --filter @epiquest/mobile dice:digits`.
 *
 * A phone has no canvas to draw text on a texture as the web does: each digit is a flat mesh.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { URL } from "node:url";
import opentype from "opentype.js";
import { ShapeGeometry, ShapePath } from "three";

const OUTPUT = new URL("../src/features/dice/tray/digits.json", import.meta.url);
const file = readFileSync(
  createRequire(import.meta.url).resolve("@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf"),
);
const bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
const font = opentype.parse(bytes);

/** Outline of a digit. Font files draw upward, opentype.js downward: `y` is turned back. */
function shapesOf(digit) {
  const path = new ShapePath();
  for (const c of font.getPath(digit, 0, 0, 1).commands) {
    if (c.type === "M") path.moveTo(c.x, -c.y);
    else if (c.type === "L") path.lineTo(c.x, -c.y);
    else if (c.type === "Q") path.quadraticCurveTo(c.x1, -c.y1, c.x, -c.y);
    else if (c.type === "C") path.bezierCurveTo(c.x1, -c.y1, c.x2, -c.y2, c.x, -c.y);
  }
  return path.toShapes(false);
}
const round = (value) => Math.round(value * 1000) / 1000;

const digits = Array.from({ length: 10 }, (_, digit) => {
  const geometry = new ShapeGeometry(shapesOf(String(digit)), 3);
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const height = max.y - min.y;
  const points = [];
  const position = geometry.getAttribute("position");
  // Height of 1, centered: digits are placed side by side by their widths.
  for (let i = 0; i < position.count; i++) {
    points.push(
      round((position.getX(i) - (min.x + max.x) / 2) / height),
      round((position.getY(i) - (min.y + max.y) / 2) / height),
    );
  }
  return {
    width: round((max.x - min.x) / height),
    points,
    triangles: Array.from(geometry.index.array),
  };
});
writeFileSync(OUTPUT, `${JSON.stringify(digits)}\n`);
