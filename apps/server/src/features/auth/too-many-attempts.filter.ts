import { type ArgumentsHost, Catch, type ExceptionFilter } from "@nestjs/common";
import type { Response } from "express";
import { TooManyAttemptsException } from "./auth-errors.js";

/** Ajoute l'en-tête `Retry-After` à une réponse `429`, puis renvoie le corps habituel. */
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
