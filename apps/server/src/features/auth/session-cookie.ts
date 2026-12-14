import type { CookieOptions } from "express";
import { SESSION_DURATION_MS } from "./session-token.js";

export const SESSION_COOKIE = "epiquest_session";

/** Session cookie attributes (SEC-05): never readable by the page's JavaScript. */
export function sessionCookieOptions(secure: boolean): CookieOptions {
  return { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: SESSION_DURATION_MS };
}

/**
 * Reads a cookie from the `Cookie` header (`a=1; epiquest_session=xyz`). Returns `undefined` if
 * the header is missing, if the cookie is not in it or if its value is badly encoded.
 */
export function readCookie(header: string | undefined, name: string): string | undefined {
  if (header === undefined) return undefined;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1 || part.slice(0, separator).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return undefined;
    }
  }
  return undefined;
}
