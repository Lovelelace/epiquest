import {
  MAP_IMAGE_FIELD,
  mapImageListSchema,
  mapImageSchema,
  mapListSchema,
  savedMapSchema,
  type CreateMapRequest,
  type MapImage,
  type MapSummary,
  type SavedMap,
  type UpdateMapRequest,
} from "@epiquest/schemas";
import { z } from "zod";
import { API_URL } from "./api";
import { apiRequest } from "./http";

/** `?user=` for the demo user at the demo campaign; a real game uses the session cookie. */
function identity(demoUserId: string | undefined): string {
  return demoUserId === undefined ? "" : `?user=${encodeURIComponent(demoUserId)}`;
}

/** The campaign's map library (ADR 0007), for its GM. */
export function mapLibrary(campaignId: string, demoUserId: string | undefined) {
  const campaign = `/campaigns/${encodeURIComponent(campaignId)}`;
  const as = identity(demoUserId);
  return {
    list: async (): Promise<MapSummary[]> =>
      (await apiRequest(mapListSchema, `${campaign}/maps${as}`)).maps,
    create: (request: CreateMapRequest): Promise<SavedMap> =>
      apiRequest(savedMapSchema, `${campaign}/maps${as}`, { method: "POST", body: request }),
    get: (mapId: string): Promise<SavedMap> =>
      apiRequest(savedMapSchema, `${campaign}/maps/${encodeURIComponent(mapId)}${as}`),
    update: (mapId: string, map: UpdateMapRequest): Promise<SavedMap> =>
      apiRequest(savedMapSchema, `${campaign}/maps/${encodeURIComponent(mapId)}${as}`, {
        method: "PUT",
        body: map,
      }),
    remove: async (mapId: string): Promise<void> => {
      await apiRequest(z.null(), `${campaign}/maps/${encodeURIComponent(mapId)}${as}`, {
        method: "DELETE",
      });
    },
    images: async (): Promise<MapImage[]> =>
      (await apiRequest(mapImageListSchema, `${campaign}/map-images${as}`)).images,
    upload: (file: File): Promise<MapImage> => {
      const form = new FormData();
      form.append(MAP_IMAGE_FIELD, file);
      return apiRequest(mapImageSchema, `${campaign}/map-images${as}`, {
        method: "POST",
        body: form,
      });
    },
    removeImage: async (imageId: string): Promise<void> => {
      await apiRequest(z.null(), `${campaign}/map-images/${encodeURIComponent(imageId)}${as}`, {
        method: "DELETE",
      });
    },
    imageUrl: (imageId: string): string =>
      `${API_URL}${campaign}/map-images/${encodeURIComponent(imageId)}${as}`,
  };
}

export type MapLibrary = ReturnType<typeof mapLibrary>;

/** The table's background masked for players, at a given version (ADR 0007). */
export function tableBackgroundUrl(
  campaignId: string,
  demoUserId: string | undefined,
  version: string,
): string {
  const query = new URLSearchParams({
    version,
    ...(demoUserId === undefined ? {} : { user: demoUserId }),
  });
  return `${API_URL}/campaigns/${encodeURIComponent(campaignId)}/table/background?${query.toString()}`;
}

/** Pages of a campaign's map library, keeping the demo user at the demo campaign. */
export const mapPaths = {
  library: (campaignId: string, demoUserId?: string) =>
    `/campaigns/${encodeURIComponent(campaignId)}/maps${identity(demoUserId)}`,
  editor: (campaignId: string, mapId: string, demoUserId?: string) =>
    `/campaigns/${encodeURIComponent(campaignId)}/maps/${encodeURIComponent(mapId)}${identity(demoUserId)}`,
};
