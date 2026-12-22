import { isInteriorWall, wallKey } from "@epiquest/rules";
import {
  MAX_MAP_IMAGES_PER_CAMPAIGN,
  MAX_MAPS_PER_CAMPAIGN,
  type CampaignId,
  type CreateMapRequest,
  type GridPosition,
  type MapImage,
  type MapSummary,
  type SavedMap,
  type UpdateMapRequest,
} from "@epiquest/schemas";
import { Inject, Injectable } from "@nestjs/common";
import { MapException } from "./map-errors.js";
import { maskMapImage, prepareMapImage } from "./map-images.js";
import { MAP_REPOSITORY, type MapRepository } from "./maps.repository.js";

/** Another place that may show a picture, such as the game table and its save points. */
export type ImageUseCheck = (campaignId: CampaignId, imageId: string) => Promise<boolean>;

/** Masked images kept in memory: the last versions sent to players (ADR 0007). */
const MASK_CACHE_SIZE = 32;

/**
 * The map library of each campaign (access: `MapAccess`). The table reads the maps it places and
 * asks for the background masked for players.
 */
@Injectable()
export class MapsService {
  private readonly masks = new Map<string, Promise<Buffer>>();
  private readonly imageUseChecks = new Set<ImageUseCheck>();

  constructor(@Inject(MAP_REPOSITORY) private readonly repository: MapRepository) {}

  listMaps(campaignId: CampaignId): Promise<MapSummary[]> {
    return this.repository.listMaps(campaignId);
  }

  /** A map of the campaign, or `null`: also how the table finds the map it places. */
  findMap(campaignId: CampaignId, mapId: string): Promise<SavedMap | null> {
    return this.repository.findMap(campaignId, mapId);
  }

  async getMap(campaignId: CampaignId, mapId: string): Promise<SavedMap> {
    const map = await this.repository.findMap(campaignId, mapId);
    if (map === null) throw new MapException("MAP_NOT_FOUND");
    return map;
  }

  async createMap(campaignId: CampaignId, request: CreateMapRequest): Promise<SavedMap> {
    if ((await this.repository.countMaps(campaignId)) >= MAX_MAPS_PER_CAMPAIGN) {
      throw new MapException("TOO_MANY_MAPS");
    }
    return this.repository.createMap(campaignId, request);
  }

  async updateMap(
    campaignId: CampaignId,
    mapId: string,
    request: UpdateMapRequest,
  ): Promise<SavedMap> {
    if (!request.walls.every((wall) => isInteriorWall(wall, request))) {
      throw new MapException("WALL_OUTSIDE_MAP");
    }
    if (
      request.backgroundImageId !== null &&
      (await this.repository.findImage(campaignId, request.backgroundImageId)) === null
    ) {
      throw new MapException("MAP_IMAGE_NOT_FOUND");
    }
    const walls = [...new Map(request.walls.map((wall) => [wallKey(wall), wall])).values()];
    const map = await this.repository.updateMap(campaignId, mapId, { ...request, walls });
    if (map === null) throw new MapException("MAP_NOT_FOUND");
    return map;
  }

  async removeMap(campaignId: CampaignId, mapId: string): Promise<void> {
    if (!(await this.repository.removeMap(campaignId, mapId))) {
      throw new MapException("MAP_NOT_FOUND");
    }
  }

  listImages(campaignId: CampaignId): Promise<MapImage[]> {
    return this.repository.listImages(campaignId);
  }

  async uploadImage(campaignId: CampaignId, file: Buffer): Promise<MapImage> {
    if ((await this.repository.countImages(campaignId)) >= MAX_MAP_IMAGES_PER_CAMPAIGN) {
      throw new MapException("TOO_MANY_MAP_IMAGES");
    }
    return this.repository.createImage(campaignId, await prepareMapImage(file));
  }

  async imageData(campaignId: CampaignId, imageId: string): Promise<Buffer> {
    const data = await this.repository.imageData(campaignId, imageId);
    if (data === null) throw new MapException("MAP_IMAGE_NOT_FOUND");
    return data;
  }

  /** Registers a place that may show pictures; returns the function that removes it. */
  addImageUseCheck(check: ImageUseCheck): () => void {
    this.imageUseChecks.add(check);
    return () => this.imageUseChecks.delete(check);
  }

  async removeImage(campaignId: CampaignId, imageId: string): Promise<void> {
    if (await this.isImageUsed(campaignId, imageId)) throw new MapException("MAP_IMAGE_IN_USE");
    if (!(await this.repository.removeImage(campaignId, imageId))) {
      throw new MapException("MAP_IMAGE_NOT_FOUND");
    }
  }

  /**
   * The background as players may see it. `version` names the image and the revealed cells
   * (`backgroundVersion`): the same version is masked once.
   */
  private async isImageUsed(campaignId: CampaignId, imageId: string): Promise<boolean> {
    if (await this.repository.isImageUsed(imageId)) return true;
    for (const check of this.imageUseChecks) {
      if (await check(campaignId, imageId)) return true;
    }
    return false;
  }

  /** A deleted game's maps and pictures go with it. */
  removeCampaign(campaignId: CampaignId): Promise<void> {
    return this.repository.removeCampaign(campaignId);
  }

  maskedBackground(
    campaignId: CampaignId,
    imageId: string,
    grid: { columns: number; rows: number },
    revealedCells: readonly GridPosition[],
    version: string,
  ): Promise<Buffer> {
    const cached = this.masks.get(version);
    if (cached !== undefined) return cached;
    const revealed = new Set(revealedCells.map((cell) => `${cell.column}:${cell.row}`));
    const masked = this.imageData(campaignId, imageId).then((image) =>
      maskMapImage(image, grid, revealed),
    );
    this.masks.set(version, masked);
    masked.catch(() => this.masks.delete(version));
    if (this.masks.size > MASK_CACHE_SIZE) {
      this.masks.delete(this.masks.keys().next().value!);
    }
    return masked;
  }
}
