import { MAX_GRID_SIZE } from "@epiquest/schemas";
import { useId, useState } from "react";
import { resize, type MapDraft } from "../draft";
import { BUTTON, FIELD } from "../styles";

/** Name and size of the map. A smaller size drops the walls left outside, and says so. */
export function MapSettings({
  draft,
  onChange,
  onAnnounce,
}: {
  draft: MapDraft;
  onChange: (draft: MapDraft) => void;
  onAnnounce: (message: string) => void;
}) {
  const ids = useId();
  const [size, setSize] = useState({ columns: draft.columns, rows: draft.rows });
  const sizeChanged = size.columns !== draft.columns || size.rows !== draft.rows;

  function applySize(): void {
    const next = resize(draft, size.columns, size.rows);
    const dropped = draft.walls.length - next.walls.length;
    onChange(next);
    onAnnounce(
      `Map resized to ${size.columns} by ${size.rows} squares${dropped > 0 ? `; ${dropped} walls or doors outside it were removed` : ""}.`,
    );
  }

  return (
    <section aria-labelledby={`${ids}-title`} className="space-y-2">
      <h2 id={`${ids}-title`} className="font-semibold">
        Name and size
      </h2>
      <label className="flex flex-col gap-1">
        Name
        <input
          value={draft.name}
          maxLength={120}
          required
          onChange={(event) => onChange({ ...draft, name: event.target.value })}
          className={FIELD}
        />
      </label>
      <div className="flex flex-wrap items-end gap-2">
        {(["columns", "rows"] as const).map((dimension) => (
          <label key={dimension} className="flex flex-col gap-1">
            {dimension === "columns" ? "Squares wide" : "Squares tall"}
            <input
              type="number"
              min={1}
              max={MAX_GRID_SIZE}
              value={size[dimension]}
              onChange={(event) =>
                setSize({
                  ...size,
                  [dimension]: Math.min(MAX_GRID_SIZE, Math.max(1, Number(event.target.value))),
                })
              }
              className={`${FIELD} w-24`}
            />
          </label>
        ))}
        <button type="button" className={BUTTON} disabled={!sizeChanged} onClick={applySize}>
          Apply the size
        </button>
      </div>
    </section>
  );
}
