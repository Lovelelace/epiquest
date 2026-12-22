import type { z } from "zod";
import { API_URL } from "./api-url";
import { expireSession, sessionToken } from "./session";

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

/** No answer from the API: no network, wrong address, server stopped or too slow. */
export class NetworkError extends Error {
  constructor() {
    super("Could not reach the server. Check your connection and try again.");
  }
}

interface ErrorBody {
  code?: unknown;
  message?: unknown;
  details?: unknown;
}

const TIMEOUT_MS = 10_000;

/** Calls the API and validates the response against its shared contract. */
export async function apiRequest<T extends z.ZodType>(
  schema: T,
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<z.infer<T>> {
  const token = sessionToken();
  const response = await send(path, init, token);
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && token) expireSession(token);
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

async function send(
  path: string,
  init: { method?: string; body?: unknown },
  token: string | null,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(`${API_URL}${path}`, {
      method: init.method ?? "GET",
      headers: {
        ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: init.body === undefined ? null : JSON.stringify(init.body),
      // Android would keep the web's session cookie by itself: the app never uses it.
      credentials: "omit",
      signal: controller.signal,
    });
  } catch {
    throw new NetworkError();
  } finally {
    clearTimeout(timer);
  }
}

/** Message to show for any failed call. */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError || error instanceof NetworkError
    ? error.message
    : "Something went wrong. Please try again.";
}
