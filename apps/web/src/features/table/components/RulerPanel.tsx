"use client";

import type { GridPosition, TableMap } from "@epiquest/schemas";
import { useId, type FormEvent } from "react";
import { describeRuler, type Ruler } from "../ruler";

const FIELD = "w-16 rounded border border-slate-500 bg-white px-2 py-1 text-slate-900";
const BUTTON =
  "min-h-6 rounded border border-slate-400 px-3 py-1 text-sm font-medium hover:bg-slate-800";

/**
 * Under the map: the measured distance, announced to screen readers, and the same measure from
 * the keyboard (A11Y-05), since the map itself is only visual.
 */
export function RulerPanel({
  ruler,
  map,
  onChange,
  hint,
}: {
  ruler: Ruler;
  map: Pick<TableMap, "columns" | "rows">;
  onChange: (ruler: Ruler) => void;
  /** How to measure with the mouse in this view. */
  hint: string;
}) {
  const ids = useId();

  function onSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const cell = (column: string, row: string): GridPosition => ({
      column: Math.min(map.columns, Math.max(1, Number(data.get(column)))) - 1,
      row: Math.min(map.rows, Math.max(1, Number(data.get(row)))) - 1,
    });
    onChange({ from: cell("fromColumn", "fromRow"), to: cell("toColumn", "toRow") });
  }

  const cellFields = (prefix: "from" | "to", legend: string, start: GridPosition | undefined) => (
    <fieldset className="flex items-end gap-2">
      <legend className="text-sm">{legend}</legend>
      <label className="flex flex-col text-sm">
        Column
        <input
          name={`${prefix}Column`}
          type="number"
          min={1}
          max={map.columns}
          required
          defaultValue={(start?.column ?? 0) + 1}
          className={FIELD}
        />
      </label>
      <label className="flex flex-col text-sm">
        Row
        <input
          name={`${prefix}Row`}
          type="number"
          min={1}
          max={map.rows}
          required
          defaultValue={(start?.row ?? 0) + 1}
          className={FIELD}
        />
      </label>
    </fieldset>
  );

  return (
    <div className="w-full space-y-2 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <p role="status" className="min-h-6 font-medium text-amber-200">
          {ruler === null ? hint : describeRuler(ruler)}
        </p>
        {ruler === null ? null : (
          <button type="button" className={BUTTON} onClick={() => onChange(null)}>
            Clear the measure
          </button>
        )}
      </div>
      <details>
        <summary className="cursor-pointer">Measure with the keyboard</summary>
        <form
          key={JSON.stringify(ruler)}
          aria-labelledby={`${ids}-title`}
          onSubmit={onSubmit}
          className="mt-2 flex flex-wrap items-end gap-4"
        >
          <span id={`${ids}-title`} className="sr-only">
            Measure a distance
          </span>
          {cellFields("from", "From", ruler?.from)}
          {cellFields("to", "To", ruler?.to ?? undefined)}
          <button type="submit" className={BUTTON}>
            Measure
          </button>
        </form>
      </details>
    </div>
  );
}
