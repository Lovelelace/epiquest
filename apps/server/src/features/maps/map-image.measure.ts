import { cpus, platform, release } from "node:os";
import { performance } from "node:perf_hooks";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { maskMapImage, prepareMapImage } from "./map-images.js";

// Cost of the map pictures (CODE-25): docs/measurements/map-images.md.
const ITERATIONS = Number(process.env.MAP_IMAGE_ITERATIONS ?? 20);
const WARMUP = Number(process.env.MAP_IMAGE_WARMUP ?? 3);

const SCENARIOS = [
  { name: "Small battle map", width: 1000, height: 750, columns: 20, rows: 15 },
  { name: "Large battle map", width: 2048, height: 1536, columns: 40, rows: 30 },
  { name: "Region map", width: 4096, height: 3072, columns: 100, rows: 75 },
] as const;

interface Summary {
  median: number;
  p95: number;
  max: number;
}

function summarize(samples: readonly number[]): Summary {
  const sorted = [...samples].sort((a, b) => a - b);
  const at = (ratio: number): number =>
    sorted[Math.min(sorted.length - 1, Math.floor(ratio * sorted.length))] ?? 0;
  return { median: at(0.5), p95: at(0.95), max: sorted.at(-1) ?? 0 };
}

const format = (summary: Summary): string =>
  `median ${summary.median.toFixed(0)} ms, p95 ${summary.p95.toFixed(0)} ms, max ${summary.max.toFixed(0)} ms`;

async function measure(run: () => Promise<unknown>): Promise<Summary> {
  const samples: number[] = [];
  for (let index = 0; index < WARMUP + ITERATIONS; index++) {
    const start = performance.now();
    await run();
    if (index >= WARMUP) samples.push(performance.now() - start);
  }
  return summarize(samples);
}

// Noise compresses like a busy drawing, unlike a plain color.
async function noisyPng(width: number, height: number): Promise<Buffer> {
  const pixels = Buffer.alloc(width * height * 3);
  let seed = 7;
  for (let index = 0; index < pixels.length; index++) {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    pixels[index] = seed % 256;
  }
  return sharp(pixels, { raw: { width, height, channels: 3 } })
    .png()
    .toBuffer();
}

// The left half of the map revealed: as many fog edges as a real session, or more.
function halfRevealed(columns: number, rows: number): Set<string> {
  const keys = new Set<string>();
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns / 2; column++) keys.add(`${column}:${row}`);
  }
  return keys;
}

describe("map image measurement", () => {
  it("times the upload preparation and the masking for players", async () => {
    const lines: string[] = [];
    for (const scenario of SCENARIOS) {
      const upload = await noisyPng(scenario.width, scenario.height);
      const stored = (await prepareMapImage(upload)).data;
      const grid = { columns: scenario.columns, rows: scenario.rows };
      const revealed = halfRevealed(scenario.columns, scenario.rows);
      const prepare = await measure(() => prepareMapImage(upload));
      const mask = await measure(() => maskMapImage(stored, grid, revealed));
      const masked = await maskMapImage(stored, grid, revealed);
      const size = `${scenario.width} × ${scenario.height}, ${scenario.columns} × ${scenario.rows} cells`;
      lines.push(
        `${scenario.name} (${size}): upload ${(upload.length / 1e6).toFixed(1)} MB, stored ${(stored.length / 1e6).toFixed(2)} MB, masked ${(masked.length / 1e6).toFixed(2)} MB`,
        `  preparation: ${format(prepare)}`,
        `  masking: ${format(mask)}`,
      );
    }
    const report = [
      `Machine: ${cpus()[0]?.model ?? "unknown"} (${cpus().length} cores), ${platform()} ${release()}, Node ${process.version}, sharp ${sharp.versions.sharp ?? "?"}`,
      `Parameters: ${ITERATIONS} runs measured after ${WARMUP} warm-up runs`,
      ...lines,
    ].join("\n");
    process.stdout.write(`\n${report}\n\n`);
    expect(lines).toHaveLength(SCENARIOS.length * 3);
  }, 600_000);
});
