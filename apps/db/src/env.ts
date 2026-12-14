import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** .env file at the repository root (same path from src/ and from dist/). */
const ROOT_ENV_FILE = fileURLToPath(new URL("../../../.env", import.meta.url));

/**
 * Loads the repository root .env file if it exists. Variables that are already set
 * (Docker, CI) keep their value: the file is only used in local development.
 */
export function loadRootEnvFile(path: string = ROOT_ENV_FILE): void {
  if (existsSync(path)) {
    process.loadEnvFile(path);
  }
}

/** Reads the PostgreSQL connection URL and fails with a clear message if it is missing. */
export function getDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const url = env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env or pass the variable to the process.",
    );
  }
  return url;
}
