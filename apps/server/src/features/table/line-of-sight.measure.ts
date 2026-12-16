import { cpus, platform, release } from "node:os";
import { performance } from "node:perf_hooks";
import { visibleCells, type GridCell, type GridSize, type Wall } from "@epiquest/rules";
import { describe, expect, it } from "vitest";
import { createDemoTableState } from "./demo-table.js";

/*
 * Measurement of the line of sight cost (CODE-25).
 * Parameters (environment variables): LOS_ITERATIONS, LOS_WARMUP.
 * Results and method: docs/measurements/line-of-sight.md.
 */
const ITERATIONS = Number(process.env.LOS_ITERATIONS ?? 200);
const WARMUP = Number(process.env.LOS_WARMUP ?? 20);
const LARGE: GridSize = { columns: 100, rows: 100 };
const ROOM_SIZE = 10;
const PILLAR_COUNT = 400;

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

function format(summary: Summary): string {
  return `median ${summary.median.toFixed(2)} ms, p95 ${summary.p95.toFixed(2)} ms, max ${summary.max.toFixed(2)} ms`;
}

/** Times `visibleCells` for every viewer, together: the cost of one fog update for a party. */
function measure(walls: readonly Wall[], size: GridSize, viewers: readonly GridCell[]): Summary {
  const samples: number[] = [];
  for (let index = 0; index < WARMUP + ITERATIONS; index++) {
    const start = performance.now();
    for (const viewer of viewers) visibleCells(walls, size, viewer);
    if (index >= WARMUP) samples.push(performance.now() - start);
  }
  return summarize(samples);
}

/** Dungeon: 10 × 10 rooms, each side with a door in its middle, every other door open. */
function dungeonWalls(): Wall[] {
  const walls: Wall[] = [];
  for (let line = ROOM_SIZE; line < LARGE.columns; line += ROOM_SIZE) {
    for (let along = 0; along < LARGE.rows; along++) {
      const isDoorway = along % ROOM_SIZE === ROOM_SIZE / 2;
      const door = isDoorway ? { door: { isOpen: Math.floor(along / ROOM_SIZE) % 2 === 0 } } : {};
      walls.push({ orientation: "vertical", column: line, row: along, ...door });
      walls.push({ orientation: "horizontal", column: along, row: line, ...door });
    }
  }
  return walls;
}

/** Hall: pillars of one cell (four walls each) scattered with a fixed pseudo-random sequence. */
function pillarWalls(): Wall[] {
  let seed = 7;
  const next = (max: number) => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return 1 + (seed % (max - 2));
  };
  return Array.from({ length: PILLAR_COUNT }, (): Wall[] => {
    const column = next(LARGE.columns);
    const row = next(LARGE.rows);
    return [
      { orientation: "vertical", column, row },
      { orientation: "vertical", column: column + 1, row },
      { orientation: "horizontal", column, row },
      { orientation: "horizontal", column, row: row + 1 },
    ];
  }).flat();
}

const CENTER: GridCell = { column: 50, row: 50 };
const PARTY: GridCell[] = [
  { column: 48, row: 48 },
  { column: 52, row: 48 },
  { column: 48, row: 52 },
  { column: 52, row: 52 },
];

describe("line of sight measurement", () => {
  it("times visibleCells on the demo map and on 100 × 100 maps", () => {
    const demo = createDemoTableState().map;
    const results = [
      ["Demo table (12 × 9), 1 viewer", measure(demo.walls, demo, [{ column: 1, row: 1 }])],
      ["100 × 100 without walls, 1 viewer", measure([], LARGE, [CENTER])],
      ["100 × 100 without walls, party of 4", measure([], LARGE, PARTY)],
      [
        `100 × 100 hall with ${PILLAR_COUNT} pillars, party of 4`,
        measure(pillarWalls(), LARGE, PARTY),
      ],
      ["100 × 100 dungeon of 10 × 10 rooms, party of 4", measure(dungeonWalls(), LARGE, PARTY)],
    ] as const;
    const report = [
      `Machine: ${cpus()[0]?.model ?? "unknown"} (${cpus().length} cores), ${platform()} ${release()}, Node ${process.version}`,
      `Parameters: ${ITERATIONS} runs measured after ${WARMUP} warm-up runs`,
      ...results.map(([name, summary]) => `${name}: ${format(summary)}`),
    ].join("\n");
    process.stdout.write(`\n${report}\n\n`);
    expect(results).toHaveLength(5);
  });
});
