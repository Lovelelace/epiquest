import { invitationPreviewSchema, type Campaign, type InvitationPreview } from "@epiquest/schemas";
import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseFilters,
} from "@nestjs/common";
import type { Request } from "express";
import { TooManyAttemptsFilter } from "../../shared/rate-limit/too-many-attempts.filter.js";
import { AuthService } from "../auth/auth.service.js";
import { InvitationsService } from "./invitations.service.js";

/**
 * Invitations by code (`K7QM2XTA`, or as typed: `k7qm-2xta`). Looking needs no session; joining
 * does. Too many wrong codes give `429 TOO_MANY_ATTEMPTS` with `Retry-After`.
 */
@Controller("invitations")
@UseFilters(TooManyAttemptsFilter)
export class InvitationsController {
  constructor(
    private readonly invitations: InvitationsService,
    private readonly auth: AuthService,
  ) {}

  /** The game behind the code, and where the visitor stands (`open`, `full`, `member`, `banned`). */
  @Get(":code")
  async preview(@Req() request: Request, @Param("code") code: string): Promise<InvitationPreview> {
    const account = await this.auth.optionalAccountForCookies(request.headers.cookie);
    const preview = await this.invitations.preview(code, {
      ip: clientIp(request),
      userId: account?.id ?? null,
    });
    return invitationPreviewSchema.parse(preview);
  }

  /** Joins the game as a player; a member already in it gets the game back. */
  @Post(":code/join")
  @HttpCode(HttpStatus.OK)
  async join(@Req() request: Request, @Param("code") code: string): Promise<Campaign> {
    const account = await this.auth.accountForCookies(request.headers.cookie);
    return this.invitations.join(code, { ip: clientIp(request), userId: account.id });
  }
}

/** Client address, for the attempt limit. Behind a proxy, see `trust proxy`. */
const clientIp = (request: Request) => request.ip ?? request.socket.remoteAddress ?? "unknown";
