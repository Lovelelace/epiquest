import { type ArgumentsHost, Catch, type ExceptionFilter } from "@nestjs/common";
import type { Response } from "express";
import { TooManyAttemptsException } from "./too-many-attempts.js";

/** Adds the `Retry-After` header to a `429` response, then sends the usual body. */
@Catch(TooManyAttemptsException)
export class TooManyAttemptsFilter implements ExceptionFilter<TooManyAttemptsException> {
  catch(exception: TooManyAttemptsException, host: ArgumentsHost): void {
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(exception.getStatus())
      .setHeader("Retry-After", String(exception.retryAfterSeconds))
      .json(exception.getResponse());
  }
}
