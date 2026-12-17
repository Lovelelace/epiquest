import { mapSummarySchema, type SavedMap } from "@epiquest/schemas";
import { vi } from "vitest";

export const CAMPAIGN_ID = "5e0c4a3b-2d1f-4e6a-9b8c-7d6e5f4a3b2c";

export function savedMap(overrides: Partial<SavedMap> = {}): SavedMap {
  return {
    id: "7a2d2c8f-4d2b-4e66-8a1f-2b3c4d5e6f70",
    campaignId: CAMPAIGN_ID,
    name: "Goblin Cave",
    columns: 6,
    rows: 4,
    walls: [],
    backgroundImageId: null,
    createdAt: "2026-12-16T10:00:00.000Z",
    updatedAt: "2026-12-16T10:00:00.000Z",
    ...overrides,
  };
}

const json = (body: unknown, status = 200) =>
  new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

/** A map library API kept in memory, behind `fetch`. */
export function mockMapApi(initial: SavedMap[] = [savedMap()]) {
  const maps = new Map(initial.map((map) => [map.id, map]));
  const fetchMock = vi.fn((input: string, init?: RequestInit) => {
    const { pathname } = new URL(input);
    const method = init?.method ?? "GET";
    const mapId = /\/maps\/([^/]+)$/.exec(pathname)?.[1];
    if (pathname.endsWith("/map-images")) return Promise.resolve(json({ images: [] }));
    if (pathname.endsWith("/maps") && method === "GET") {
      const summaries = [...maps.values()].map((map) => mapSummarySchema.parse(map));
      return Promise.resolve(json({ maps: summaries }));
    }
    if (pathname.endsWith("/maps") && method === "POST") {
      const request = JSON.parse(String(init?.body)) as Pick<SavedMap, "name" | "columns" | "rows">;
      const map = savedMap({ ...request, id: "9c4f4eab-6f4d-4a88-8c3b-4d5e6f708192" });
      maps.set(map.id, map);
      return Promise.resolve(json(map, 201));
    }
    const map = mapId === undefined ? undefined : maps.get(mapId);
    if (map === undefined) {
      return Promise.resolve(json({ code: "MAP_NOT_FOUND", message: "No such map." }, 404));
    }
    if (method === "PUT") {
      const updated = { ...map, ...(JSON.parse(String(init?.body)) as Partial<SavedMap>) };
      maps.set(map.id, updated);
      return Promise.resolve(json(updated));
    }
    if (method === "DELETE") {
      maps.delete(map.id);
      return Promise.resolve(json(null, 204));
    }
    return Promise.resolve(json(map));
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, stored: (id: string) => maps.get(id) };
}
