"use client";

import { isInteriorWall, wallOnSide } from "@epiquest/rules";
import type { GridPosition, MapImage, Wall } from "@epiquest/schemas";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { describeWall, TableMap, WallList, wallKind, type CellActivation } from "@/features/table";
import { ApiError } from "@/shared/lib/http";
import { mapLibrary } from "@/shared/lib/maps";
import {
  draftOf,
  isSameDraft,
  placeEdges,
  removeEdges,
  setDoorOpen,
  wallAt,
  type MapDraft,
} from "../draft";
import { PRIMARY_BUTTON } from "../styles";
import { BackgroundPicker } from "./BackgroundPicker";
import { EdgeForm } from "./EdgeForm";
import { EditorHelp } from "./EditorHelp";
import { EditorTools, type EditorTool } from "./EditorTools";
import { MapSettings } from "./MapSettings";

/**
 * Map editor: walls, doors, size and picture, saved in the campaign's library. The map is the
 * one of the game table, so that what the GM draws looks the same once placed.
 */
export function MapEditor({
  campaignId,
  demoUserId,
  mapId,
  libraryHref,
}: {
  campaignId: string;
  /** The demo user at the demo campaign; a real game uses the session. */
  demoUserId: string | undefined;
  mapId: string;
  libraryHref: string;
}) {
  const library = useMemo(() => mapLibrary(campaignId, demoUserId), [campaignId, demoUserId]);
  const [saved, setSaved] = useState<MapDraft | null>(null);
  const [draft, setDraft] = useState<MapDraft | null>(null);
  const [images, setImages] = useState<MapImage[]>([]);
  const [tool, setTool] = useState<EditorTool>("walls");
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const isDirty = draft !== null && saved !== null && !isSameDraft(draft, saved);

  useEffect(() => {
    let isCancelled = false;
    Promise.all([library.get(mapId), library.images()])
      .then(([map, stored]) => {
        if (isCancelled) return;
        setSaved(draftOf(map));
        setDraft(draftOf(map));
        setImages(stored);
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          setLoadError(error instanceof ApiError ? error.message : "The map could not be loaded.");
        }
      });
    return () => {
      isCancelled = true;
    };
  }, [library, mapId]);

  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  if (loadError !== null) return <p role="alert">{loadError}</p>;
  if (draft === null) return <p role="status">Loading the map…</p>;

  const cells: GridPosition[] = Array.from({ length: draft.columns * draft.rows }, (_, index) => ({
    column: index % draft.columns,
    row: Math.floor(index / draft.columns),
  }));

  function onCellActivate(cell: GridPosition, { side }: CellActivation): void {
    if (draft === null) return;
    const edge = wallOnSide(cell, side);
    if (!isInteriorWall(edge, draft)) {
      setMessage("The outer edge of the map is already closed: click near an inner edge.");
      return;
    }
    const existing = wallAt(draft, edge);
    if (tool === "doors" && existing?.door !== undefined) {
      toggleDoor(existing);
    } else if (tool === "doors") {
      setDraft(placeEdges(draft, [edge], true));
      setMessage(`Closed door placed ${describeWall(edge)}.`);
    } else if (existing === undefined) {
      setDraft(placeEdges(draft, [edge], false));
      setMessage(`Wall placed ${describeWall(edge)}.`);
    } else {
      setDraft(removeEdges(draft, [edge]));
      setMessage(`${wallKind(existing)} removed ${describeWall(edge)}.`);
    }
  }

  function toggleDoor(door: Wall): void {
    if (draft === null || door.door === undefined) return;
    const isOpen = !door.door.isOpen;
    setDraft(setDoorOpen(draft, door, isOpen));
    setMessage(`Door ${isOpen ? "opened" : "closed"} ${describeWall(door)}.`);
  }

  async function save(): Promise<void> {
    if (draft === null) return;
    if (draft.name.trim() === "") {
      setMessage("Give the map a name before saving it.");
      return;
    }
    setIsSaving(true);
    try {
      const map = await library.update(mapId, { ...draft, name: draft.name.trim() });
      setSaved(draftOf(map));
      setDraft(draftOf(map));
      setMessage("Map saved. Place it from the game table, in the Map tab.");
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : "The map could not be saved.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="space-y-3">
        <p role="status" className="min-h-6 font-medium">
          {message}
        </p>
        <TableMap
          map={draft}
          revealedCells={cells}
          tokens={[]}
          fog="translucent"
          onCellActivate={onCellActivate}
          backgroundUrl={
            draft.backgroundImageId === null ? null : library.imageUrl(draft.backgroundImageId)
          }
        />
        <WallList walls={draft.walls} onDoorToggle={toggleDoor} />
      </div>
      <aside aria-label="Editing the map" className="space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className={PRIMARY_BUTTON}
            disabled={!isDirty || isSaving}
            onClick={() => void save()}
          >
            {isSaving ? "Saving…" : "Save the map"}
          </button>
          <span className="text-sm">{isDirty ? "Unsaved changes" : "Everything is saved"}</span>
          <Link
            href={libraryHref}
            className="text-sm text-blue-800 underline"
            onClick={(event) => {
              if (
                isDirty &&
                !window.confirm("Leave the editor? Your unsaved changes will be lost.")
              ) {
                event.preventDefault();
              }
            }}
          >
            Back to the maps
          </Link>
        </div>
        <EditorHelp startsOpen={draft.walls.length === 0 && draft.backgroundImageId === null} />
        <EditorTools tool={tool} onChange={setTool} />
        <MapSettings
          key={`${draft.columns}x${draft.rows}`}
          draft={draft}
          onChange={setDraft}
          onAnnounce={setMessage}
        />
        <BackgroundPicker
          draft={draft}
          images={images}
          library={library}
          onChange={setDraft}
          onImagesChange={setImages}
          onAnnounce={setMessage}
        />
        <EdgeForm draft={draft} onChange={setDraft} onAnnounce={setMessage} />
      </aside>
    </div>
  );
}
