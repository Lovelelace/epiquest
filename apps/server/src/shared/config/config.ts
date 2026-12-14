import { getDatabaseUrl } from "@epiquest/db";

export interface AppConfig {
  port: number;
  /** Allowed origin for calls from the web client (HTTP CORS and Socket.IO). */
  webOrigin: string;
  databaseUrl: string;
  /**
   * Session cookie with the `Secure` attribute (SEC-05). Always true, unless
   * `COOKIE_INSECURE=true` for local development over HTTP.
   */
  secureCookies: boolean;
}

/** Reads the configuration from environment variables and fails clearly if it is invalid. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port <= 0) {
    throw new Error(`Invalid PORT: "${env.PORT}" (expected: positive integer).`);
  }
  return {
    port,
    webOrigin: env.WEB_ORIGIN ?? "http://localhost:3001",
    databaseUrl: getDatabaseUrl(env),
    secureCookies: env.COOKIE_INSECURE !== "true",
  };
}
