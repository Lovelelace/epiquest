import type { z } from "zod";
import { API_URL } from "./api";

/** Error returned by the API in the `{ code, message, details? }` format. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

interface ErrorBody {
  code?: unknown;
  message?: unknown;
  details?: unknown;
}

/** Calls the API and validates the response against its shared contract. */
export async function apiRequest<T extends z.ZodType>(
  schema: T,
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<z.infer<T>> {
  // A form (file upload) goes as is: the browser sets its multipart type.
  const form = init.body instanceof FormData ? init.body : null;
  const response = await fetch(`${API_URL}${path}`, {
    method: init.method ?? "GET",
    headers: init.body === undefined || form !== null ? {} : { "Content-Type": "application/json" },
    body: form ?? (init.body === undefined ? null : JSON.stringify(init.body)),
    credentials: "include",
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (payload ?? {}) as ErrorBody; // the server's uniform error shape (CODE-17)
    throw new ApiError(
      response.status,
      typeof error.code === "string" ? error.code : "UNKNOWN_ERROR",
      typeof error.message === "string" ? error.message : "Something went wrong. Please try again.",
      error.details,
    );
  }
  return schema.parse(payload);
}
