import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  PayloadTooLargeException,
} from "@nestjs/common";
import type { Response } from "express";
import { MapException } from "./map-errors.js";

/** The upload limit is enforced while receiving: its refusal gets the map error body. */
@Catch(PayloadTooLargeException)
export class UploadTooLargeFilter implements ExceptionFilter<PayloadTooLargeException> {
  catch(_exception: PayloadTooLargeException, host: ArgumentsHost): void {
    const error = new MapException("MAP_IMAGE_TOO_LARGE");
    host.switchToHttp().getResponse<Response>().status(error.getStatus()).json(error.getResponse());
  }
}
