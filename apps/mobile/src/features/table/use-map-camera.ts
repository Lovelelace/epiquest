import type { GridPosition } from "@epiquest/schemas";
import { useState } from "react";
import { useWindowDimensions } from "react-native";
import {
  cellAt,
  centerOn,
  follow,
  type Grip,
  type Point,
  type Size,
  type Viewport,
  wholeMap,
  zoomAt,
} from "./viewport";

const ZOOM_STEP = 1.5;

export interface MapCamera {
  frame: Size;
  viewport: Viewport;
  follow: (from: Grip, to: Grip) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  showAll: () => void;
  showCell: (position: GridPosition) => void;
  /** The cell under a point of the frame, or `null` beside the map. */
  cellAt: (at: Point) => GridPosition | null;
}

/** What the player looks at on a map of this size, in cells: the whole map at first. */
export function useMapCamera(columns: number, rows: number): MapCamera {
  const window = useWindowDimensions();
  const map = { width: columns, height: rows };
  // The whole width, and never more than half the screen: the rest is for the words.
  const frame = {
    width: window.width,
    height: Math.min((window.width * rows) / columns, window.height / 2),
  };
  // The view belongs to a map and a frame: another map, or a turned screen, starts again.
  const key = [columns, rows, frame.width, frame.height].join(" ");
  const [chosen, setChosen] = useState<{ key: string; viewport: Viewport } | null>(null);
  const start = wholeMap(map, frame);
  const change = (next: (viewport: Viewport) => Viewport) =>
    setChosen((current) => ({
      key,
      viewport: next(current?.key === key ? current.viewport : start),
    }));
  const middle = { x: frame.width / 2, y: frame.height / 2 };

  const viewport = chosen?.key === key ? chosen.viewport : start;

  return {
    frame,
    viewport,
    cellAt: (at) => cellAt(viewport, at, map),
    follow: (from, to) => change((viewport) => follow(viewport, from, to, map, frame)),
    zoomIn: () => change((viewport) => zoomAt(viewport, ZOOM_STEP, middle, map, frame)),
    zoomOut: () => change((viewport) => zoomAt(viewport, 1 / ZOOM_STEP, middle, map, frame)),
    showAll: () => setChosen(null),
    showCell: (position) => change((viewport) => centerOn(viewport, position, map, frame)),
  };
}
