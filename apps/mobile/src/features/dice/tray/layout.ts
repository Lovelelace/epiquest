/** Room between two dice, in die units (a die is about 2 wide). */
const SPACING = 2.55;
/** From a die at rest to the rim: a thrown die rolls less than that before it stops. */
const MARGIN = 2.4;

export interface TrayLayout {
  /** Size of the felt. The fewer the dice, the smaller the tray: they look bigger. */
  width: number;
  depth: number;
  /** Where each die comes to rest: `x` to the right, `z` toward the player. */
  places: { x: number; z: number }[];
}

export function trayLayout(count: number): TrayLayout {
  const columns = count <= 3 ? Math.max(1, count) : count <= 6 ? 3 : count <= 12 ? 4 : 6;
  const rows = Math.max(1, Math.ceil(count / columns));
  const places = Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / columns);
    // The last row may be shorter: it is centered too.
    const inRow = Math.min(columns, count - row * columns);
    return {
      x: ((index % columns) - (inRow - 1) / 2) * SPACING,
      z: (row - (rows - 1) / 2) * SPACING,
    };
  });
  const width = Math.max(8, (columns - 1) * SPACING + 2 * MARGIN);
  // At least deep enough to fill the height of the view.
  const depth = Math.max(width * 0.74, (rows - 1) * SPACING + MARGIN * 1.5);
  return { width, depth, places };
}
