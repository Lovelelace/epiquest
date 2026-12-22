/** Side of each die, in dp: the more dice in the tray, the smaller they are. */
export function dieSize(count: number): number {
  if (count <= 2) return 96;
  if (count <= 6) return 72;
  if (count <= 12) return 56;
  return 42;
}
