import { fogPath, gridPath } from "./map-shapes";
import { centerOn, follow, gripOf, moveBy, wholeMap, zoomAt } from "./viewport";

const map = { width: 20, height: 10 };
const frame = { width: 400, height: 300 };
const start = wholeMap(map, frame);

describe("Moving and zooming the map", () => {
  it("starts with the whole map, centered", () => {
    expect(start).toEqual({ x: 0, y: -2.5, cell: 20 });
  });

  it("keeps what is under the fingers in place while zooming", () => {
    const at = { x: 100, y: 150 };
    const zoomed = zoomAt(start, 2, at, map, frame);
    expect(zoomed.cell).toBe(40);
    expect(zoomed.x + at.x / zoomed.cell).toBeCloseTo(start.x + at.x / start.cell);
    expect(zoomed.y + at.y / zoomed.cell).toBeCloseTo(start.y + at.y / start.cell);
  });

  it("never leaves the map, nor zooms out of it", () => {
    const zoomed = zoomAt(start, 2, { x: 0, y: 150 }, map, frame);
    expect(moveBy(zoomed, { x: 9999, y: 9999 }, map, frame)).toMatchObject({ x: 0, y: 0 });
    expect(moveBy(zoomed, { x: -9999, y: -9999 }, map, frame)).toMatchObject({ x: 10, y: 2.5 });
    expect(zoomAt(zoomed, 0.01, { x: 50, y: 50 }, map, frame)).toEqual(start);
    expect(zoomAt(start, 1000, { x: 0, y: 0 }, map, frame).cell).toBe(96);
  });

  it("centers a cell", () => {
    expect(centerOn(start, { column: 9, row: 4 }, map, frame)).toEqual({
      x: 4.5,
      y: 0.75,
      cell: 40,
    });
  });

  it("follows one finger, then two, without a jump in between", () => {
    const zoomed = zoomAt(start, 2, { x: 200, y: 150 }, map, frame);
    const one = gripOf([{ x: 200, y: 150 }])!;
    const moved = follow(zoomed, one, gripOf([{ x: 160, y: 150 }])!, map, frame);
    expect(moved.x).toBeCloseTo(zoomed.x + 1);
    const two = gripOf([
      { x: 100, y: 150 },
      { x: 200, y: 150 },
    ])!;
    expect(follow(moved, one, two, map, frame)).toBe(moved);
    const wider = gripOf([
      { x: 75, y: 150 },
      { x: 225, y: 150 },
    ])!;
    expect(follow(moved, two, wider, map, frame).cell).toBeCloseTo(60);
    expect(gripOf([])).toBeNull();
  });
});

describe("Shapes of the map", () => {
  it("covers each run of hidden cells once", () => {
    const revealed = [
      { column: 1, row: 0 },
      { column: 0, row: 1 },
    ];
    expect(fogPath(3, 2, revealed)).toBe(
      "M0 0h100v100h-100zM200 0h100v100h-100zM100 100h200v100h-200z",
    );
    expect(fogPath(1, 1, [{ column: 0, row: 0 }])).toBe("");
  });

  it("draws the grid", () => {
    expect(gridPath(1, 1)).toBe("M0 0v100M100 0v100M0 0h100M0 100h100");
  });
});
