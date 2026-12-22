import type { PlayerTemplate } from "@epiquest/schemas";
import { describeArea, tokensInArea } from "../areas";

/** Text equivalent of the areas drawn on the map (A11Y-11), with who stands in each. */
export function AreaList({
  areas,
  map,
  tokens,
}: {
  areas: readonly PlayerTemplate[];
  map: { columns: number; rows: number };
  tokens: readonly { name: string; position: { column: number; row: number } }[];
}) {
  if (areas.length === 0) return null;
  return (
    <section aria-labelledby="area-list-title" className="mt-4 space-y-2">
      <h2 id="area-list-title" className="font-display text-lg font-bold text-parchment-50">
        Areas of effect
      </h2>
      <ul className="list-disc space-y-1 pl-5">
        {areas.map((area) => {
          const caught = tokensInArea(area, map, tokens).map((token) => token.name);
          return (
            <li key={area.id}>
              <span className="font-semibold">{area.label}</span>: {describeArea(area)}.{" "}
              {caught.length === 0 ? "Nobody inside." : `Inside: ${caught.join(", ")}.`}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
