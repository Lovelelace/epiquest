import { CELL_SIDES, isInteriorWall, wallOnSide, type CellSide } from "@epiquest/rules";
import { useId } from "react";
import { CELL_SIDE_LABELS } from "@/features/table";
import { placeEdges, rectangle, removeEdges, type MapDraft } from "../draft";
import { BUTTON, FIELD } from "../styles";

/** Walls and doors from the keyboard, along one side of an area (A11Y-05). */
export function EdgeForm({
  draft,
  onChange,
  onAnnounce,
}: {
  draft: MapDraft;
  onChange: (draft: MapDraft) => void;
  onAnnounce: (message: string) => void;
}) {
  const ids = useId();

  function apply(form: HTMLFormElement | null, action: "walls" | "doors" | "remove"): void {
    if (form === null || !form.reportValidity()) return;
    const data = new FormData(form);
    const side = data.get("side") as CellSide;
    const cell = (name: string) => Number(data.get(name)) - 1;
    const edges = rectangle(
      { column: cell("fromColumn"), row: cell("fromRow") },
      { column: cell("toColumn"), row: cell("toRow") },
    )
      .map((square) => wallOnSide(square, side))
      .filter((edge) => isInteriorWall(edge, draft));
    if (edges.length === 0) {
      onAnnounce("Nothing to change: this side of the area is the outer edge of the map.");
      return;
    }
    const count = edges.length;
    if (action === "remove") {
      onChange(removeEdges(draft, edges));
      onAnnounce(`${count} edges cleared.`);
    } else {
      onChange(placeEdges(draft, edges, action === "doors"));
      const noun = action === "doors" ? "closed door" : "wall";
      onAnnounce(`${count} ${noun}${count > 1 ? "s" : ""} placed.`);
    }
  }

  return (
    <form
      aria-labelledby={`${ids}-title`}
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        apply(event.currentTarget, "walls");
      }}
    >
      <h2 id={`${ids}-title`} className="font-semibold">
        Walls and doors from the keyboard
      </h2>
      <p className="text-sm text-slate-700">
        Along one side of every square of an area, squares counted from 1.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        {(
          [
            ["fromColumn", "Start column", draft.columns],
            ["fromRow", "Start row", draft.rows],
            ["toColumn", "End column", draft.columns],
            ["toRow", "End row", draft.rows],
          ] as const
        ).map(([name, label, maximum]) => (
          <label key={name} className="flex flex-col gap-1">
            {label}
            <input
              name={name}
              type="number"
              min={1}
              max={maximum}
              required
              defaultValue={1}
              className={`${FIELD} w-20`}
            />
          </label>
        ))}
        <label className="flex flex-col gap-1">
          Side
          <select name="side" defaultValue="east" className={FIELD}>
            {CELL_SIDES.map((side) => (
              <option key={side} value={side}>
                {CELL_SIDE_LABELS[side]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={BUTTON}>
          Place walls
        </button>
        <button
          type="button"
          className={BUTTON}
          onClick={(event) => apply(event.currentTarget.form, "doors")}
        >
          Place closed doors
        </button>
        <button
          type="button"
          className={BUTTON}
          onClick={(event) => apply(event.currentTarget.form, "remove")}
        >
          Clear
        </button>
      </div>
    </form>
  );
}
