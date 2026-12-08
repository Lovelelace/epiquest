import type { Wall } from "@epiquest/schemas";
import { useId } from "react";
import { describeWall } from "../labels";

/**
 * Alternative textuelle des murs de la carte (A11Y-11). Repliée par défaut : une carte peut avoir
 * beaucoup de murs, et le tableau des jetons reste le premier contenu à lire.
 */
export function WallList({ walls }: { walls: readonly Wall[] }) {
  const titleId = useId();
  if (walls.length === 0) return <p className="text-sm text-slate-700">Aucun mur visible.</p>;
  return (
    <details className="text-sm">
      <summary id={titleId} className="cursor-pointer font-medium">
        Murs ({walls.length})
      </summary>
      <ul aria-labelledby={titleId} className="mt-1 list-disc pl-6">
        {walls.map((wall) => (
          <li key={`${wall.orientation}-${wall.column}-${wall.row}`}>Mur {describeWall(wall)}</li>
        ))}
      </ul>
    </details>
  );
}
