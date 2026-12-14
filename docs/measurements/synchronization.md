# GM → players synchronization delay

Reproducible measurement required by CODE-25 (issue #56). It answers one question: how much
time passes between a GM action and its reception by every connected player?

## Running the measurement

```sh
pnpm install
pnpm --filter @epiquest/schemas build
pnpm --filter @epiquest/server measure:sync
# Variant: SYNC_PLAYERS=20 SYNC_ITERATIONS=1000 pnpm --filter @epiquest/server measure:sync
```

| Variable          | Role                                      | Default |
| ----------------- | ----------------------------------------- | ------- |
| `SYNC_PLAYERS`    | Number of connections in the players room | 6       |
| `SYNC_ITERATIONS` | Number of measured moves                  | 500     |
| `SYNC_WARMUP`     | Warm-up moves, excluded from the figures  | 50      |

The measurement is not part of `pnpm test`: a time threshold in CI would depend on the machine's
load and make the tests flaky (TEST-05).

## Method

Code: `apps/server/src/features/table/sync-latency.measure.ts`.

1. A real NestJS + Socket.IO server starts on a free port (WebSocket transport), with the demo
   table.
2. A GM joins the `gm` room, then `SYNC_PLAYERS` players join the `players` room.
3. On each iteration, the GM moves a visible token (`table:move-token`). The timer starts just
   before sending and stops when every player has received the view for the expected revision.
   We record the delay of the last player ("all players received"), that of the first one, and
   that of the GM's acknowledgment.
4. Separately, the cost of `projectForPlayers` is measured over 2,000 calls, on the demo table
   and on a large table (100 × 100 grid half revealed, 200 tokens, 50 rolls).

The measured delay covers message validation, the action, the projection (two per action: the
view before and after, so that nothing is sent to players when nothing visible has changed),
serialization, WebSocket sending and client-side decoding. The server and clients run in the
same Node process on the same machine: **real network latency is not part of the
measurement** and adds up in production (one way client → server → client).

## Results

Measurement of November 24, 2026, branch `feat/56-mesure-synchronisation`.
Machine: Intel Xeon @ 2.10 GHz (4 cores), Linux 6.18, Node 22.23.

| Scenario                      | Median  | p95     | Maximum |
| ----------------------------- | ------- | ------- | ------- |
| 6 players: all received       | 0.64 ms | 0.94 ms | 3.45 ms |
| 6 players: first player       | 0.52 ms | 0.80 ms | 3.35 ms |
| 6 players: GM acknowledgment  | 0.48 ms | 0.75 ms | 3.30 ms |
| 20 players: all received      | 0.85 ms | 1.82 ms | 4.79 ms |
| 20 players: GM acknowledgment | 0.54 ms | 1.11 ms | 2.37 ms |

| Cost of `projectForPlayers`         | Median | p95      |
| ----------------------------------- | ------ | -------- |
| Demo table (12 × 9)                 | 3.3 µs | 5.2 µs   |
| Large table (100 × 100, 200 tokens) | 645 µs | 1,250 µs |

## Interpretation

- The server adds less than 2 ms at p95, even with 20 players: the perceived delay will be the
  network's. The usage goal (a GM action visible "immediately" at the table, under 100 ms) is
  met as long as network latency stays under ~90 ms.
- A single projection is computed per action and shared by the whole players room: the cost
  does not depend on the number of players.
- On a very large map, the projection exceeds one millisecond at p95 and the full state is sent
  on every action. If the map editor (feature 5) produces such maps, two options, to be
  measured before coding them (CODE-26): send diffs rather than the full state, and keep the
  last projected view in memory instead of recomputing it.
