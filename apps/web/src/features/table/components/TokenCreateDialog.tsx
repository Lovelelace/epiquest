"use client";

import {
  DEFAULT_TOKEN_SPEED_FEET,
  MAX_TOKEN_SPEED_FEET,
  TABLE_EVENTS,
  type GridPosition,
  type NewToken,
  type TableMap,
  type TokenKind,
} from "@epiquest/schemas";
import { useState, type FormEvent } from "react";
import { Alert, Button, CheckboxField, Dialog, SelectField, TextField } from "@/shared/components";
import { TOKEN_KIND_LABELS } from "../labels";
import { describeDistance, feetToMetres, metresToFeet } from "../movement";
import type { TablePlayer } from "../players";
import type { SendAction } from "./GmControls";

const NOBODY = "";

/**
 * The GM puts a token of their own making on the map (a familiar, a companion, a crate): name,
 * kind, cell (the one clicked with the Token tool), maximum HP (none for an object), speed in
 * metres, visibility, and the player it belongs to.
 */
export function TokenCreateDialog({
  open,
  cell,
  map,
  campaignId,
  players,
  send,
  onClose,
  onCreated,
}: {
  open: boolean;
  /** The cell clicked with the Token tool, or the middle of the map. */
  cell: GridPosition;
  map: TableMap;
  campaignId: string;
  players: readonly TablePlayer[];
  send: SendAction;
  onClose: () => void;
  onCreated: (message: string) => void;
}) {
  const [error, setError] = useState<string>();
  const [isSaving, setIsSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const name = String(data.get("name")).trim();
    const hitPoints = String(data.get("hitPoints")).trim();
    const ownerId = String(data.get("ownerId"));
    const speed = metresToFeet(Number(data.get("speed")));
    const token: Partial<NewToken> = {
      name,
      kind: data.get("kind") as TokenKind,
      position: { column: Number(data.get("column")) - 1, row: Number(data.get("row")) - 1 },
      isVisibleToPlayers: data.get("isVisibleToPlayers") === "on",
      hitPoints:
        hitPoints === "" ? null : { current: Number(hitPoints), maximum: Number(hitPoints) },
      speed,
      ownerId: ownerId === NOBODY ? null : ownerId,
    };
    setIsSaving(true);
    setError(undefined);
    const ack = await send(TABLE_EVENTS.addTokens, { campaignId, tokens: [token] });
    setIsSaving(false);
    if (!ack.ok) {
      setError(ack.error.message);
      return;
    }
    const owner = players.find((player) => player.id === token.ownerId);
    onCreated(
      `${name} placed on the map, ${describeDistance(speed)} of speed${owner === undefined ? "" : `, given to ${owner.name}`}.`,
    );
  }

  return (
    <Dialog open={open} title="Add a token" onClose={onClose} canClose={!isSaving}>
      <form
        key={`${cell.column}-${cell.row}`}
        aria-label="Add a token"
        onSubmit={(event) => void submit(event)}
        className="mt-4 grid gap-4"
      >
        {error ? <Alert tone="error" title={error} /> : null}
        <TextField label="Name" name="name" required maxLength={120} autoComplete="off" />
        <div className="grid grid-cols-2 gap-3">
          <SelectField label="Kind" name="kind" defaultValue="character" className="max-w-full">
            {(Object.keys(TOKEN_KIND_LABELS) as TokenKind[]).map((kind) => (
              <option key={kind} value={kind}>
                {TOKEN_KIND_LABELS[kind]}
              </option>
            ))}
          </SelectField>
          <SelectField label="Player" name="ownerId" defaultValue={NOBODY} className="max-w-full">
            <option value={NOBODY}>Nobody (GM only)</option>
            {players.map((player) => (
              <option key={player.id} value={player.id}>
                {player.name}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Column"
            name="column"
            type="number"
            min={1}
            max={map.columns}
            required
            defaultValue={cell.column + 1}
          />
          <TextField
            label="Row"
            name="row"
            type="number"
            min={1}
            max={map.rows}
            required
            defaultValue={cell.row + 1}
          />
          <TextField
            label="Maximum HP"
            name="hitPoints"
            type="number"
            min={1}
            max={10000}
            hint="Empty: no HP (an object)."
          />
          <TextField
            label="Speed (m)"
            name="speed"
            type="number"
            min={0}
            max={feetToMetres(MAX_TOKEN_SPEED_FEET)}
            step={1.5}
            required
            defaultValue={feetToMetres(DEFAULT_TOKEN_SPEED_FEET)}
            hint="1.5 m per cell."
          />
        </div>
        <CheckboxField label="Visible to players" name="isVisibleToPlayers" defaultChecked />
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="quiet" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSaving}>
            {isSaving ? "Adding…" : "Add the token"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
