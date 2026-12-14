import type { CookieOptions } from "express";
import { SESSION_DURATION_MS } from "./session-token.js";

export const SESSION_COOKIE = "epiquest_session";

/** Attributs du cookie de session (SEC-05) : jamais lisible par le JavaScript de la page. */
export function sessionCookieOptions(secure: boolean): CookieOptions {
  return { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: SESSION_DURATION_MS };
}

/**
 * Lit un cookie dans l'en-tête `Cookie` (`a=1; epiquest_session=xyz`). Renvoie `undefined` si
 * l'en-tête est absent, si le cookie n'y est pas ou si sa valeur est mal encodée.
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
