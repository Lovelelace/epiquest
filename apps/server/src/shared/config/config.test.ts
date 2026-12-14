import { describe, expect, it } from "vitest";
import { loadConfig } from "./config.js";

const DATABASE_URL = "postgres://localhost/test";

describe("loadConfig", () => {
  it("applies the default values", () => {
    expect(loadConfig({ DATABASE_URL })).toEqual({
      port: 3000,
      webOrigin: "http://localhost:3001",
      databaseUrl: DATABASE_URL,
      secureCookies: true,
    });
  });

  it("removes the Secure attribute from the session cookie only when explicitly requested", () => {
    expect(loadConfig({ DATABASE_URL, COOKIE_INSECURE: "true" }).secureCookies).toBe(false);
    expect(loadConfig({ DATABASE_URL, COOKIE_INSECURE: "1" }).secureCookies).toBe(true);
  });

  it("rejects an invalid port", () => {
    expect(() => loadConfig({ DATABASE_URL, PORT: "abc" })).toThrow(/Invalid PORT/);
  });

  it("requires DATABASE_URL", () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL/);
  });
});
