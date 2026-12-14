import { createHash, randomBytes } from "node:crypto";

/** Durée d'une session : 30 jours, sans prolongation automatique (ADR 0005). */
export const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

/** Nouveau jeton de session : 32 octets aléatoires sûrs, en base64url. */
export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Empreinte SHA-256 du jeton, seule valeur gardée en base. */
export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
