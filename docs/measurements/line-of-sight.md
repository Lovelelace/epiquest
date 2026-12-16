# Line of sight cost

Reproducible measurement required by CODE-25. It answers one question: how long does the server
need to compute what one token, or a whole party, sees on a map?

## Running the measurement

```sh
pnpm install
pnpm --filter @epiquest/rules build
pnpm --filter @epiquest/schemas build
pnpm --filter @epiquest/server measure:line-of-sight
# Variant: LOS_ITERATIONS=1000 pnpm --filter @epiquest/server measure:line-of-sight
```

| Variable         | Role                                    | Default |
| ---------------- | --------------------------------------- | ------- |
| `LOS_ITERATIONS` | Number of measured runs per scenario    | 200     |
| `LOS_WARMUP`     | Warm-up runs, excluded from the figures | 20      |

The measurement is not part of `pnpm test`: a time threshold in CI would depend on the machine's
load and make the tests flaky (TEST-05).

## Method

Code: `apps/server/src/features/table/line-of-sight.measure.ts`, on the functions of `@epiquest/rules`.

Each run calls `visibleCells` once per viewer and times the whole: it is the cost of one fog
update. Scenarios:

- the demo table (`createDemoTableState`: 12 × 9, the low wall and the ruins), viewer on Lyra's
  cell;
- a 100 × 100 map without walls, the worst case: every segment goes to the map edge;
- a 100 × 100 hall with 400 pillars of one cell;
- a 100 × 100 dungeon of 10 × 10 rooms, a door in the middle of each side, every other door
  open.

The party is four viewers around the map center.

## Results

Measurement of December 16, 2026, branch `feat/line-of-sight`.
Machine: AMD Ryzen 7 7735U (8 cores, 16 threads), Linux 6.18 (WSL2), Node 22.18.

| Scenario                                | Median  | p95     | Maximum |
| --------------------------------------- | ------- | ------- | ------- |
| Demo table, 1 viewer                    | 0.03 ms | 0.15 ms | 0.26 ms |
| 100 × 100 without walls, 1 viewer       | 4.14 ms | 5.53 ms | 7.30 ms |
| 100 × 100 without walls, party of 4     | 17.0 ms | 23.5 ms | 30.3 ms |
| 100 × 100 hall with pillars, party of 4 | 5.47 ms | 7.01 ms | 10.2 ms |
| 100 × 100 dungeon, party of 4           | 2.75 ms | 3.64 ms | 5.06 ms |

First version, which looked up each crossed edge in a set of text keys (`"v:3:2"`): 73 ms
median for one viewer on the 100 × 100 map without walls, 292 ms for a party of four. Reading
the walls from two arrays indexed by edge made it about 20 times faster.

## Interpretation

- On the demo table, the cost is negligible.
- The worst case, a party of four on a 100 × 100 map without any wall, stays under 25 ms at
  p95. Added to the synchronization delay (under 2 ms at p95,
  [synchronization.md](synchronization.md)), a GM action that moves a token and updates the fog
  stays well under the 100 ms usage goal.
- Walls make the computation cheaper, since segments stop at the first wall: real maps cost less
  than the empty map.
- The fog only needs updating when a token moves or a door opens, not on every action. If many
  tokens or larger maps make it too slow, shadow casting is the next step (ADR 0006), to be
  measured before coding it (CODE-26).
