"use client";

import type { Wall } from "@epiquest/schemas";
import { useId } from "react";
import { describeWall, wallKind } from "../labels";
import { buttonClasses } from "@/shared/components";

/**
 * Text alternative to the map's walls and doors (A11Y-11). Collapsed by default: a map can have
 * many walls, and the token table remains the first content to read.
 * `onDoorToggle` (GM view): each door gets a button that opens or closes it.
 */
export function WallList({
  walls,
  onDoorToggle,
}: {
  walls: readonly Wall[];
  onDoorToggle?: (door: Wall) => void;
}) {
  const titleId = useId();
  if (walls.length === 0) return <p className="text-sm text-parchment-300">No visible walls.</p>;
  return (
    <details className="text-sm">
      <summary id={titleId} className="cursor-pointer font-medium">
        Walls ({walls.length})
      </summary>
      <ul aria-labelledby={titleId} className="mt-1 list-disc space-y-1 pl-6">
        {walls.map((wall) => (
          <li key={`${wall.orientation}-${wall.column}-${wall.row}`}>
            <span>{`${wallKind(wall)} ${describeWall(wall)}`}</span>
            {onDoorToggle === undefined || wall.door === undefined ? null : (
              <button
                type="button"
                onClick={() => onDoorToggle(wall)}
                aria-label={`${wall.door.isOpen ? "Close" : "Open"} the door ${describeWall(wall)}`}
                className={`ml-2 ${buttonClasses("quiet", "sm")}`}
              >
                {wall.door.isOpen ? "Close" : "Open"}
              </button>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}
