import { createHash, randomBytes } from "node:crypto";

/** Session duration: 30 days, with no automatic extension (ADR 0005). */
export const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

/** New session token: 32 secure random bytes, in base64url. */
export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

/** SHA-256 hash of the token, the only value kept in the database. */
export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
