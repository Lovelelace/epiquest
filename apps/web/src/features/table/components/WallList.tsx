import type { Wall } from "@epiquest/schemas";
import { useId } from "react";
import { describeWall } from "../labels";

/**
 * Text alternative to the map's walls (A11Y-11). Collapsed by default: a map can have many walls,
 * and the token table remains the first content to read.
 */
export function WallList({ walls }: { walls: readonly Wall[] }) {
  const titleId = useId();
  if (walls.length === 0) return <p className="text-sm text-parchment-300">No visible walls.</p>;
  return (
    <details className="text-sm">
      <summary id={titleId} className="cursor-pointer font-medium">
        Walls ({walls.length})
      </summary>
      <ul aria-labelledby={titleId} className="mt-1 list-disc pl-6">
        {walls.map((wall) => (
          <li key={`${wall.orientation}-${wall.column}-${wall.row}`}>Wall {describeWall(wall)}</li>
        ))}
      </ul>
    </details>
  );
}
