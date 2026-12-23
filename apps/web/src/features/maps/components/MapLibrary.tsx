"use client";

import { MAX_GRID_SIZE, type MapSummary } from "@epiquest/schemas";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { ApiError } from "@/shared/lib/http";
import { mapLibrary, mapPaths } from "@/shared/lib/maps";
import { BUTTON, FIELD, PRIMARY_BUTTON } from "../styles";

/** The campaign's maps: create one, open it in the editor, delete it. */
export function MapLibrary({
  campaignId,
  demoUserId,
}: {
  campaignId: string;
  /** The demo user at the demo campaign; a real game uses the session. */
  demoUserId: string | undefined;
}) {
  const ids = useId();
  const router = useRouter();
  const editorHref = (mapId: string) => mapPaths.editor(campaignId, mapId, demoUserId);
  const library = useMemo(() => mapLibrary(campaignId, demoUserId), [campaignId, demoUserId]);
  const [maps, setMaps] = useState<MapSummary[] | null>(null);
  const [message, setMessage] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    let isCancelled = false;
    library
      .list()
      .then((found) => {
        if (!isCancelled) setMaps(found);
      })
      .catch((error: unknown) => {
        if (!isCancelled) {
          setMessage(error instanceof ApiError ? error.message : "The maps could not be loaded.");
        }
      });
    return () => {
      isCancelled = true;
    };
  }, [library]);

  async function create(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setIsCreating(true);
    try {
      const map = await library.create({
        name: String(data.get("name")).trim(),
        columns: Number(data.get("columns")),
        rows: Number(data.get("rows")),
      });
      router.push(editorHref(map.id));
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : "The map could not be created.");
      setIsCreating(false);
    }
  }

  async function remove(map: MapSummary): Promise<void> {
    if (!window.confirm(`Delete the map "${map.name}"? This cannot be undone.`)) return;
    try {
      await library.remove(map.id);
      setMaps((current) => current?.filter((candidate) => candidate.id !== map.id) ?? null);
      setMessage(`Map "${map.name}" deleted.`);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : "The map could not be deleted.");
    }
  }

  return (
    <div className="space-y-8">
      <p role="status" className="min-h-6 font-medium">
        {message}
      </p>
      <form
        onSubmit={(event) => void create(event)}
        aria-labelledby={`${ids}-new`}
        className="space-y-3 rounded-lg border border-slate-300 p-4"
      >
        <h2 id={`${ids}-new`} className="text-xl font-semibold">
          New map
        </h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            Name
            <input name="name" required maxLength={120} className={FIELD} />
          </label>
          <label className="flex flex-col gap-1">
            Squares wide
            <input
              name="columns"
              type="number"
              min={1}
              max={MAX_GRID_SIZE}
              defaultValue={20}
              required
              className={`${FIELD} w-24`}
            />
          </label>
          <label className="flex flex-col gap-1">
            Squares tall
            <input
              name="rows"
              type="number"
              min={1}
              max={MAX_GRID_SIZE}
              defaultValue={15}
              required
              className={`${FIELD} w-24`}
            />
          </label>
          <button type="submit" className={PRIMARY_BUTTON} disabled={isCreating}>
            Create and draw it
          </button>
        </div>
        <p className="text-sm text-slate-700">
          One square is 5 feet (1.5 m). You can change the size and add a picture afterwards.
        </p>
      </form>

      <section aria-labelledby={`${ids}-list`} className="space-y-3">
        <h2 id={`${ids}-list`} className="text-xl font-semibold">
          Maps of the campaign
        </h2>
        {maps === null ? (
          <p>Loading the maps…</p>
        ) : maps.length === 0 ? (
          <p>No map yet: create the first one above.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {maps.map((map) => (
              <li key={map.id} className="space-y-2 rounded-lg border border-slate-300 p-4">
                <h3 className="text-lg font-semibold">{map.name}</h3>
                <p className="text-sm text-slate-700">
                  {map.columns} × {map.rows} squares
                  {map.backgroundImageId === null ? "" : ", with a picture"}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link href={editorHref(map.id)} className={BUTTON}>
                    Edit <span className="sr-only">{map.name}</span>
                  </Link>
                  <button type="button" className={BUTTON} onClick={() => void remove(map)}>
                    Delete <span className="sr-only">{map.name}</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
