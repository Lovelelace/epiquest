# 0004 — Map walls

- Status: Proposed
- Date: 2026-12-07
- Issue: #90 (tracking: #89)

## Context

The brief asks for walls and doors that block movement and vision, then a fog of war revealed
automatically by line of sight. Until now the table map only had a name and a grid size
(`tableMapSchema`). We need a wall format shared by the rules engine (movement, then line of
sight), the server (validation, filtering of the player view) and the clients (display,
editing), which stays valid when maps move to the database.

This ADR only covers walls on a square grid. Storing maps in the database, the background
image and the hexagonal grid will get separate ADRs.

## Options considered

1. **Walls on cell edges**: a wall occupies the edge shared by two neighboring cells.
2. **Free segments** between any two points (coordinates in pixels or in fractional cells),
   like Foundry or the Universal VTT format.
3. **Wall cells**: a whole cell is a wall, impassable and opaque.

## Decision

Option 1. A wall is `{ orientation, column, row }` (`wallSchema`, `@epiquest/schemas`):

- `vertical`: left edge of cell (`column`, `row`), between columns `column - 1` and
  `column`;
- `horizontal`: top edge of cell (`column`, `row`), between rows `row - 1` and `row`.

Each edge thus has a single representation. A wall on the map's outer border is rejected: the
map border already stops everything. The map holds the list of its walls (`map.walls`).

For line of sight, a wall reads directly as a segment between two grid vertices: from
(`column`, `row`) to (`column`, `row + 1`) if it is vertical, to (`column + 1`, `row`) if it is
horizontal.

The computation functions are pure and live in `@epiquest/rules` (`src/map/`): edge of a cell
(`wallOnSide`), cells separated by a wall (`cellsAlongWall`), blocked movement
(`isMoveBlocked`).

**Movement**: a step to a neighboring cell is blocked if a wall occupies the shared edge. A
longer move is accepted if there is a path of neighboring cells that crosses no wall. The GM
therefore cannot move a token through a wall; an explicit "place anywhere" action may be added
later.

**Player view**: a wall is only sent to players if at least one of the two cells it separates
is revealed. The layout of an area still in the fog does not leak (SEC-08).

Option 2 is more flexible (diagonal walls, round rooms) but requires heavier geometry to block
movement cell by cell and makes keyboard editing harder. Option 3 wastes cells and does not
allow thin walls between two rooms.

## Consequences

- Walls are edited with the keyboard (cell and side) and with the mouse (side closest to the
  click).
- Doors will be added to the same format: an optional field (for example
  `door: { isOpen }`), an open door blocking neither movement nor vision. No existing data will
  need migrating.
- A Universal VTT import will have to convert its free segments into cell edges (rounding),
  with a loss for diagonal walls.
- `tableMapSchema` defaults `walls` to `[]`: a state saved before this change remains valid.
