import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

// Repository root .env file, if it exists (variables that are already set take precedence).
if (existsSync("../../.env")) {
  process.loadEnvFile("../../.env");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema/index.ts",
  out: "./migrations",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://epiquest:epiquest@localhost:5432/epiquest",
  },
  strict: true,
  verbose: true,
});
