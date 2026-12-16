"use client";

import { AREA_SHAPES, type AreaShape } from "@epiquest/rules";
import {
  MAX_TEMPLATE_SIZE,
  TABLE_EVENTS,
  type GridPosition,
  type TableState,
} from "@epiquest/schemas";
import { useId, useState, type FormEvent } from "react";
import { AREA_SHAPE_LABELS, describeArea, tokensInArea } from "../areas";
import type { SendAction } from "./GmControls";

const FIELD = "w-20 rounded border border-slate-500 px-2 py-1";

/** The area the GM is preparing: shown on the map before it is drawn for everyone. */
export interface AreaDraft {
  label: string;
  shape: AreaShape;
  size: number;
  origin: GridPosition;
  toward: GridPosition;
  isVisibleToPlayers: boolean;
  /** What the next click on the map sets with the "Area" tool. */
  step: "origin" | "toward";
}

/** A typical size per shape: Fireball's sphere, Burning Hands' cone, Thunderwave's cube… */
export const DEFAULT_AREA_SIZES: Record<AreaShape, number> = {
  sphere: 20,
  cone: 15,
  cube: 15,
  line: 60,
};

export function initialAreaDraft(map: { columns: number; rows: number }): AreaDraft {
  const center = { column: Math.floor(map.columns / 2), row: Math.floor(map.rows / 2) };
  return {
    label: "Fireball",
    shape: "sphere",
    size: DEFAULT_AREA_SIZES.sphere,
    origin: center,
    toward: center,
    isVisibleToPlayers: true,
    step: "origin",
  };
}

/**
 * A click on the map with the "Area" tool: a sphere is centered on the cell; a cone, cube or
 * line starts from the first cell clicked and points at the second.
 */
export function aimAreaDraft(draft: AreaDraft, cell: GridPosition): AreaDraft {
  if (draft.shape === "sphere") return { ...draft, origin: cell, toward: cell, step: "origin" };
  if (draft.step === "origin") {
    return {
      ...draft,
      origin: cell,
      toward: { column: cell.column + 1, row: cell.row },
      step: "toward",
    };
  }
  return { ...draft, toward: cell, step: "origin" };
}

/**
 * Areas of effect: the GM prepares one (the "Area" map tool or the fields below), sees it on the
 * map, then draws it for the table. The list shows who stands in each area.
 */
export function GmAreaPanel({
  state,
  send,
  draft,
  onDraftChange,
}: {
  state: TableState;
  send: SendAction;
  draft: AreaDraft;
  onDraftChange: (draft: AreaDraft) => void;
}) {
  const ids = useId();
  const [feedback, setFeedback] = useState("");
  const { columns, rows } = state.map;

  function update(changes: Partial<AreaDraft>): void {
    const next = { ...draft, ...changes };
    if (next.shape === "sphere") next.toward = next.origin;
    onDraftChange(next);
  }

  function position(
    key: "origin" | "toward",
    axis: "column" | "row",
    value: string,
  ): Partial<AreaDraft> {
    const limit = axis === "column" ? columns : rows;
    const number = Math.min(limit, Math.max(1, Math.round(Number(value) || 1))) - 1;
    return { [key]: { ...draft[key], [axis]: number } };
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const label = draft.label.trim() === "" ? AREA_SHAPE_LABELS[draft.shape] : draft.label.trim();
    const ack = await send(TABLE_EVENTS.placeTemplate, {
      campaignId: state.campaignId,
      template: {
        label,
        shape: draft.shape,
        origin: draft.origin,
        toward: draft.shape === "sphere" ? draft.origin : draft.toward,
        size: draft.size,
        isVisibleToPlayers: draft.isVisibleToPlayers,
      },
    });
    if (!ack.ok) {
      setFeedback(`Refused: ${ack.error.message}`);
      return;
    }
    const caught = tokensInArea(draft, state.map, state.tokens).map((token) => token.name);
    setFeedback(
      `${label} drawn${draft.isVisibleToPlayers ? "" : " for you only"}: ${
        caught.length === 0 ? "nobody inside" : caught.join(", ")
      }.`,
    );
  }

  async function erase(templateId: string, label: string): Promise<void> {
    const ack = await send(TABLE_EVENTS.removeTemplate, {
      campaignId: state.campaignId,
      templateId,
    });
    setFeedback(ack.ok ? `${label} erased.` : `Refused: ${ack.error.message}`);
  }

  return (
    <section
      aria-labelledby={`${ids}-title`}
      className="space-y-3 rounded border-2 border-slate-300 p-3"
    >
      <h2 id={`${ids}-title`} className="text-lg font-semibold">
        Areas of effect
      </h2>
      <p className="text-sm text-slate-700">
        With the &quot;Area&quot; map tool, click the center of a sphere, or the start of a cone,
        cube or line and then the cell it points at. The fields do the same.
      </p>
      <form onSubmit={(event) => void onSubmit(event)} className="space-y-2">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            Name
            <input
              value={draft.label}
              maxLength={80}
              onChange={(event) => update({ label: event.target.value })}
              className="w-40 rounded border border-slate-500 px-2 py-1"
            />
          </label>
          <label className="flex flex-col gap-1">
            Shape
            <select
              value={draft.shape}
              onChange={(event) => {
                const shape = event.target.value as AreaShape;
                update({ shape, size: DEFAULT_AREA_SIZES[shape], step: "origin" });
              }}
              className="rounded border border-slate-500 px-2 py-1"
            >
              {AREA_SHAPES.map((shape) => (
                <option key={shape} value={shape}>
                  {AREA_SHAPE_LABELS[shape]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            {draft.shape === "sphere" ? "Radius" : draft.shape === "cube" ? "Side" : "Length"}{" "}
            (feet)
            <input
              type="number"
              min={5}
              max={MAX_TEMPLATE_SIZE}
              step={5}
              value={draft.size}
              onChange={(event) =>
                update({
                  size: Math.min(
                    MAX_TEMPLATE_SIZE,
                    Math.max(5, Math.round((Number(event.target.value) || 5) / 5) * 5),
                  ),
                })
              }
              className={FIELD}
            />
          </label>
        </div>
        <fieldset className="flex flex-wrap items-end gap-3">
          <legend className="mb-1 font-medium">
            {draft.shape === "sphere" ? "Center" : "Starts from"}
          </legend>
          <label className="flex flex-col gap-1">
            Column
            <input
              type="number"
              min={1}
              max={columns}
              value={draft.origin.column + 1}
              onChange={(event) => update(position("origin", "column", event.target.value))}
              className={FIELD}
            />
          </label>
          <label className="flex flex-col gap-1">
            Row
            <input
              type="number"
              min={1}
              max={rows}
              value={draft.origin.row + 1}
              onChange={(event) => update(position("origin", "row", event.target.value))}
              className={FIELD}
            />
          </label>
        </fieldset>
        {draft.shape === "sphere" ? null : (
          <fieldset className="flex flex-wrap items-end gap-3">
            <legend className="mb-1 font-medium">Points at</legend>
            <label className="flex flex-col gap-1">
              Column
              <input
                type="number"
                min={1}
                max={columns}
                value={draft.toward.column + 1}
                onChange={(event) => update(position("toward", "column", event.target.value))}
                className={FIELD}
              />
            </label>
            <label className="flex flex-col gap-1">
              Row
              <input
                type="number"
                min={1}
                max={rows}
                value={draft.toward.row + 1}
                onChange={(event) => update(position("toward", "row", event.target.value))}
                className={FIELD}
              />
            </label>
          </fieldset>
        )}
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="h-5 w-5"
            checked={draft.isVisibleToPlayers}
            onChange={(event) => update({ isVisibleToPlayers: event.target.checked })}
          />
          Visible to players
        </label>
        <p className="text-sm">
          Preview: {describeArea(draft)}.{" "}
          {(() => {
            const caught = tokensInArea(draft, state.map, state.tokens);
            return caught.length === 0
              ? "Nobody inside."
              : `Inside: ${caught.map((token) => token.name).join(", ")}.`;
          })()}
        </p>
        <button
          type="submit"
          className="min-h-6 rounded border-2 border-slate-900 bg-slate-900 px-3 py-1 font-semibold text-white hover:bg-slate-700"
        >
          Draw the area
        </button>
      </form>
      <p role="status" className="min-h-5 font-medium">
        {feedback}
      </p>
      {state.templates.length === 0 ? null : (
        <>
          <h3 className="font-semibold">On the map</h3>
          <ul className="space-y-2">
            {state.templates.map((template) => {
              const caught = tokensInArea(template, state.map, state.tokens);
              return (
                <li key={template.id} className="rounded border border-slate-300 p-2">
                  <p>
                    <span className="font-semibold">{template.label}</span>:{" "}
                    {describeArea(template)}
                    {template.isVisibleToPlayers ? "" : " (hidden from players)"}.
                  </p>
                  <p className="text-sm">
                    {caught.length === 0
                      ? "Nobody inside."
                      : `Inside: ${caught.map((token) => token.name).join(", ")}.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => void erase(template.id, template.label)}
                    className="mt-1 min-h-6 rounded border-2 border-slate-900 bg-white px-2 py-0.5 text-sm font-medium hover:bg-slate-100"
                  >
                    Erase <span className="sr-only">{template.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
