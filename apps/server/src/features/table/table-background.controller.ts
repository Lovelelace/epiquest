import {
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Req,
  Res,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { MapAccess, requesterOf } from "../maps/map-access.js";
import { MapsService } from "../maps/maps.service.js";
import { backgroundVersion } from "./table-maps.js";
import { TABLE_STATE_STORE, type TableStateStore } from "./table-state.store.js";

/**
 * The background of the map on the table, masked outside the revealed cells: what players may
 * see of it, never the whole image (ADR 0007, SEC-08).
 */
@Controller("campaigns/:campaignId/table")
export class TableBackgroundController {
  constructor(
    @Inject(TABLE_STATE_STORE) private readonly store: TableStateStore,
    private readonly maps: MapsService,
    private readonly access: MapAccess,
  ) {}

  @Get("background")
  async background(
    @Param("campaignId", ParseUUIDPipe) campaignId: string,
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    await this.access.roleOf(requesterOf(request), campaignId);
    const state = this.store.get(campaignId);
    const imageId = state?.map.backgroundImageId ?? null;
    const version = state === undefined ? null : backgroundVersion(state.map, state.revealedCells);
    if (state === undefined || imageId === null || version === null) {
      throw new NotFoundException({
        code: "MAP_IMAGE_NOT_FOUND",
        message: "The map on the table has no background image.",
      });
    }
    const image = await this.maps.maskedBackground(
      campaignId,
      imageId,
      state.map,
      state.revealedCells,
      version,
    );
    response.type("image/webp").setHeader("Cache-Control", "private, no-cache").send(image);
  }
}
