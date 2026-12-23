# Map picture cost

Reproducible measurement required by CODE-25. It answers two questions: how long does the server
take to prepare a picture the GM sends, and to paint the fog over it for the players (ADR 0007)?

## Running the measurement

```sh
pnpm install
pnpm --filter @epiquest/rules build
pnpm --filter @epiquest/schemas build
pnpm --filter @epiquest/server measure:map-images
# Variant: MAP_IMAGE_ITERATIONS=50 pnpm --filter @epiquest/server measure:map-images
```

| Variable               | Role                                    | Default |
| ---------------------- | --------------------------------------- | ------- |
| `MAP_IMAGE_ITERATIONS` | Number of measured runs per scenario    | 20      |
| `MAP_IMAGE_WARMUP`     | Warm-up runs, excluded from the figures | 3       |

Like the other measurements, it is not part of `pnpm test` (TEST-05).

## Method

Code: `apps/server/src/features/maps/map-image.measure.ts`, on the functions of `map-images.ts`.

- **Preparation** (`prepareMapImage`): what an upload costs once: decoding, checking the size,
  re-encoding as WebP.
- **Masking** (`maskMapImage`): what the players' copy costs, made again each time the revealed
  cells change. Half of the map is revealed, which gives a long fog edge.

The pictures are random noise: they compress badly and decode slowly, a worse case than a drawn
map. Three sizes: a 1000 × 750 battle map (20 × 15 cells), a 2048 × 1536 one (40 × 30) and a
4096 × 3072 region (100 × 75).

## Results

Measurement of December 16, 2026, branch `feat/89-map-editor`, 10 runs after 3 warm-up runs.
Machine: AMD Ryzen 7 7735U (8 cores, 16 threads), Linux 6.18 (WSL2), Node 22.18, sharp 0.35.5.

| Scenario    | Preparation (median) | Masking (median) | Masking (p95) | Players' copy |
| ----------- | -------------------- | ---------------- | ------------- | ------------- |
| 1000 × 750  | 110 ms               | 79 ms            | 94 ms         | 0.14 MB       |
| 2048 × 1536 | 452 ms               | 315 ms           | 323 ms        | 0.58 MB       |
| 4096 × 3072 | 1820 ms              | 650 ms           | 673 ms        | 0.39 MB       |

First version, which encoded the fog layer as PNG, composited it at full size and encoded WebP
at the default effort: 117 ms, 448 ms and 1818 ms median for the masking. Compositing the raw
layer, encoding with effort 1 and capping the players' copy at 2048 pixels per side
(`MASKED_MAX_SIDE`) cut the largest case by almost three.

## Interpretation

- Preparation happens once per upload: up to two seconds for a very large picture is acceptable
  behind a "sending" state.
- Masking runs once per fog version, then comes from the server's memory (the last 32 copies).
  It never delays the table: the grid and its fog are sent and drawn at once, and the players'
  browser keeps the previous picture until the new one has loaded. A newly revealed cell shows
  the picture under it at most about 0.7 s later.
- The players' copy is at most 2048 pixels wide or tall, enough for a screen; the GM keeps the
  full picture.
- If automatic fog on very large maps makes this too slow, tiles are the next step (ADR 0007,
  option C), to be measured before coding them (CODE-26).
