import { describe, expect, it } from "vitest";
import { getDatabaseUrl, loadRootEnvFile } from "./env.js";

describe("getDatabaseUrl", () => {
  it("returns DATABASE_URL when it is set", () => {
    expect(getDatabaseUrl({ DATABASE_URL: "postgres://localhost/test" })).toBe(
      "postgres://localhost/test",
    );
  });

  it("fails with an explicit message when it is missing", () => {
    expect(() => getDatabaseUrl({})).toThrow(/DATABASE_URL/);
  });
});

describe("loadRootEnvFile", () => {
  it("does nothing if the file does not exist", () => {
    expect(() => loadRootEnvFile("/nonexistent/path/.env")).not.toThrow();
  });
});
