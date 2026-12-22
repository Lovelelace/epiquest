import {
  createMapRequestSchema,
  MAP_IMAGE_FIELD,
  MAX_MAP_IMAGE_BYTES,
  updateMapRequestSchema,
  type MapImage,
  type MapImageList,
  type MapList,
  type SavedMap,
} from "@epiquest/schemas";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Res,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { parseOrReject } from "../../shared/validation/parse-or-reject.js";
import { MapException } from "./map-errors.js";
import { UploadTooLargeFilter } from "./upload-too-large.filter.js";
import { GameMasterGuard } from "./game-master.guard.js";
import { MapsService } from "./maps.service.js";

const campaign = () => new ParseUUIDPipe({ version: "4" });

/**
 * Map library and background images (ADR 0007), GM of the campaign only (`GameMasterGuard`).
 */
@Controller("campaigns/:campaignId")
@UseGuards(GameMasterGuard)
export class MapsController {
  constructor(private readonly maps: MapsService) {}

  @Get("maps")
  async list(@Param("campaignId", campaign()) campaignId: string): Promise<MapList> {
    return { maps: await this.maps.listMaps(campaignId) };
  }

  @Post("maps")
  @HttpCode(201)
  async create(
    @Param("campaignId", campaign()) campaignId: string,
    @Body() body: unknown,
  ): Promise<SavedMap> {
    return this.maps.createMap(campaignId, parseOrReject(createMapRequestSchema, body));
  }

  @Get("maps/:mapId")
  async get(
    @Param("campaignId", campaign()) campaignId: string,
    @Param("mapId", ParseUUIDPipe) mapId: string,
  ): Promise<SavedMap> {
    return this.maps.getMap(campaignId, mapId);
  }

  @Put("maps/:mapId")
  async update(
    @Param("campaignId", campaign()) campaignId: string,
    @Param("mapId", ParseUUIDPipe) mapId: string,
    @Body() body: unknown,
  ): Promise<SavedMap> {
    return this.maps.updateMap(campaignId, mapId, parseOrReject(updateMapRequestSchema, body));
  }

  @Delete("maps/:mapId")
  @HttpCode(204)
  async remove(
    @Param("campaignId", campaign()) campaignId: string,
    @Param("mapId", ParseUUIDPipe) mapId: string,
  ): Promise<void> {
    await this.maps.removeMap(campaignId, mapId);
  }

  @Get("map-images")
  async listImages(@Param("campaignId", campaign()) campaignId: string): Promise<MapImageList> {
    return { images: await this.maps.listImages(campaignId) };
  }

  @Post("map-images")
  @HttpCode(201)
  @UseFilters(UploadTooLargeFilter)
  @UseInterceptors(
    // Without a destination, multer keeps the file in memory: nothing is written to disk.
    FileInterceptor(MAP_IMAGE_FIELD, { limits: { fileSize: MAX_MAP_IMAGE_BYTES, files: 1 } }),
  )
  async upload(
    @Param("campaignId", campaign()) campaignId: string,
    @UploadedFile() file: { buffer: Buffer } | undefined,
  ): Promise<MapImage> {
    if (file === undefined) throw new MapException("UNSUPPORTED_MAP_IMAGE");
    return this.maps.uploadImage(campaignId, file.buffer);
  }

  @Get("map-images/:imageId")
  async image(
    @Param("campaignId", campaign()) campaignId: string,
    @Param("imageId", ParseUUIDPipe) imageId: string,
    @Res() response: Response,
  ): Promise<void> {
    const data = await this.maps.imageData(campaignId, imageId);
    // An image never changes once stored: its id is enough to cache it.
    response
      .type("image/webp")
      .setHeader("Cache-Control", "private, max-age=31536000, immutable")
      .send(data);
  }

  @Delete("map-images/:imageId")
  @HttpCode(204)
  async removeImage(
    @Param("campaignId", campaign()) campaignId: string,
    @Param("imageId", ParseUUIDPipe) imageId: string,
  ): Promise<void> {
    await this.maps.removeImage(campaignId, imageId);
  }
}
