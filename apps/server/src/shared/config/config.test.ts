import { describe, expect, it } from "vitest";
import { loadConfig } from "./config.js";

const DATABASE_URL = "postgres://localhost/test";

describe("loadConfig", () => {
  it("applique les valeurs par défaut", () => {
    expect(loadConfig({ DATABASE_URL })).toEqual({
      port: 3000,
      webOrigin: "http://localhost:3001",
      databaseUrl: DATABASE_URL,
      secureCookies: true,
    });
  });

  it("n'enlève l'attribut Secure du cookie de session que sur demande explicite", () => {
    expect(loadConfig({ DATABASE_URL, COOKIE_INSECURE: "true" }).secureCookies).toBe(false);
    expect(loadConfig({ DATABASE_URL, COOKIE_INSECURE: "1" }).secureCookies).toBe(true);
  });

  it("refuse un port invalide", () => {
    expect(() => loadConfig({ DATABASE_URL, PORT: "abc" })).toThrow(/PORT invalide/);
  });

  it("exige DATABASE_URL", () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL/);
  });
});
