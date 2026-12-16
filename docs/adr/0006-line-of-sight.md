# 0006 — Line of sight

- Status: Proposed
- Date: 2026-12-16
- Issue: tracking #89

## Context

The brief asks for walls and doors that block vision, and a fog of war revealed automatically
by what the characters see. Walls sit on cell edges (ADR 0004). We need one rule, computed by
the rules engine (`@epiquest/rules`), that answers "can this cell see that cell?" and lists the
cells a token sees, fast enough to run on the server after every move, on maps up to 100 × 100
cells (`MAX_GRID_SIZE`).

The rule has to be predictable for players: the same answer in both directions, no answer that
depends on a rounding error, and no peeking through the joint of two walls.

## Options considered

1. **Center to center**: a cell sees another one if the segment between their centers crosses
   no wall. The segment is walked cell by cell, in integers.
2. **Corner to corner** (the 5e grid rule for cover): from a corner of the viewer's cell, a
   line to any corner of the target cell. More permissive, and closer to the tabletop rule, but
   up to 16 lines per pair of cells and many lines that slide exactly along a wall.
3. **Shadow casting**: the visible area is computed in one sweep around the viewer, octant by
   octant. Linear in the number of cells, but a more complex algorithm, and harder to check by
   hand and to explain at the table.

## Decision

Option 1, in `src/map/line-of-sight.ts`: `hasLineOfSight(walls, size, from, to)` and
`visibleCells(walls, size, viewer)`.

- The walk crosses the edges in the order the segment meets them; integer arithmetic only
  (`(1 + 2 × columns) × rowCount` compared with `(1 + 2 × rows) × columnCount`).
- **Through a grid corner**, the segment is stopped only if both ways around the corner are
  closed. A wall that only ends on the corner hides nothing; two walls meeting there, in a
  straight line or at an angle, hide what is behind.
- **Doors**: a wall can carry `door: { isOpen }` (ADR 0004). A closed door stops sight and
  movement like a wall; an open door stops neither (`isOpenDoor`, `blockingWallKeys`,
  `isMoveBlocked`).
- The result is symmetric, and a viewer always sees its own cell.
- There is no range limit: the whole map is lit. Light sources and darkvision are a bonus of the
  brief, for a later decision.

## Consequences

- Cost measured (CODE-25, [docs/measurements/line-of-sight.md](../measurements/line-of-sight.md)):
  on a 100 × 100 map without walls, the worst case, 4.1 ms for one viewer and 24 ms at p95 for a
  party of four. Walls shorten the walk: 3.6 ms at p95 for a party of four in a dungeon.
- Walls are read from two flat arrays indexed by edge rather than a set of text keys: the text
  keys made the open map 20 times slower.
- If the automatic fog has to run on many tokens or larger maps, shadow casting (option 3) is
  the next step, to be measured against this one before coding it (CODE-26).
- Option 2 can still come back for cover (half or three-quarters cover in combat), which is a
  different question from "what does the token see".
- The table (server and clients) does not use the line of sight yet: the automatic fog and the
  doors on the table come with the map editor work (#89).
