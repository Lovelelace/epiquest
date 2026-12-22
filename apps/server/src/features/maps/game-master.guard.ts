import { Injectable, ParseUUIDPipe, type CanActivate, type ExecutionContext } from "@nestjs/common";
import type { Request } from "express";
import { MapAccess, requesterOf } from "./map-access.js";

/** GM of the campaign only, checked before an upload is read (guards run before interceptors). */
@Injectable()
export class GameMasterGuard implements CanActivate {
  private readonly uuid = new ParseUUIDPipe({ version: "4" });

  constructor(private readonly access: MapAccess) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const campaignId = String(request.params.campaignId);
    await this.uuid.transform(campaignId, { type: "param", data: "campaignId" });
    await this.access.assertGameMaster(requesterOf(request), campaignId);
    return true;
  }
}
