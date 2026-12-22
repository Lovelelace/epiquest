import { PGlite } from "@electric-sql/pglite";
import { migrationsFolder, schema } from "@epiquest/db";
import { accountSchema } from "@epiquest/schemas";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { APP_CONFIG } from "../../shared/config/config.module.js";
import type { AppConfig } from "../../shared/config/config.js";
import { AUTH_DATABASE } from "./auth-database.js";
import { AUTH_LIMITERS, createAuthLimiters, type AuthLimiters } from "./auth-limits.js";
import { AuthModule } from "./auth.module.js";
import { AUTH_CLOCK } from "./auth.service.js";
import { SESSION_DURATION_MS } from "./session-token.js";

let app: INestApplication;
let client: PGlite;
/** Clock shared by sessions and limiters: each test can move it forward. */
const clock = { now: Date.parse("2026-12-14T10:00:00Z") };
const newLimiters = () => createAuthLimiters(() => clock.now);
/** Object injected only once: each test replaces its counters with fresh ones. */
const limiters: AuthLimiters = newLimiters();

const config: AppConfig = {
  port: 3000,
  webOrigin: "http://localhost:3001",
  databaseUrl: "",
  secureCookies: true,
};

beforeAll(async () => {
  client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder });
  const moduleRef = await Test.createTestingModule({ imports: [AuthModule] })
    .overrideProvider(AUTH_DATABASE)
    .useValue(db)
    .overrideProvider(AUTH_CLOCK)
    .useValue(() => new Date(clock.now))
    .overrideProvider(AUTH_LIMITERS)
    .useValue(limiters)
    .useMocker((token) => (token === APP_CONFIG ? config : undefined))
    .compile();
  app = moduleRef.createNestApplication();
  await app.init();
}, 60_000);

afterAll(async () => {
  await app.close();
  await client.close();
});

beforeEach(async () => {
  await client.exec("delete from users");
  clock.now = Date.parse("2026-12-14T10:00:00Z");
  Object.assign(limiters, newLimiters());
});

const http = () => request(app.getHttpServer());

const lea = { email: "Lea@Example.com", displayName: "Léa", password: "correct horse battery" };

/** Session cookie set by a response (`epiquest_session=...`), without its attributes. */
function sessionCookie(response: request.Response): string {
  const cookies = ([] as string[]).concat(response.headers["set-cookie"] ?? []);
  const cookie = cookies.find((value) => value.startsWith("epiquest_session="));
  if (!cookie) throw new Error("No session cookie in the response");
  return cookie.split(";")[0] ?? "";
}

const register = (body: object = lea) => http().post("/auth/register").send(body);
const login = (body: object) => http().post("/auth/login").send(body);
const me = (cookie?: string) => {
  const call = http().get("/auth/me");
  return cookie === undefined ? call : call.set("Cookie", cookie);
};

describe("POST /auth/register", () => {
  it("creates the account, opens the session and never returns the password", async () => {
    const response = await register();
    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      email: "lea@example.com",
      displayName: "Léa",
    });
    expect(accountSchema.strict().safeParse(response.body).success).toBe(true);
    expect(JSON.stringify(response.body)).not.toContain(lea.password);
  });

  it("sets an HttpOnly, Secure, SameSite=Lax session cookie (SEC-05)", async () => {
    const cookie = String((await register()).headers["set-cookie"]);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/Secure/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).toMatch(/Max-Age=2592000/);
  });

  it("stores only the argon2id hash of the password and of the token (SEC-04)", async () => {
    const cookie = sessionCookie(await register());
    const token = cookie.slice("epiquest_session=".length);
    const { rows: users } = await client.query<{ password_hash: string }>(
      "select password_hash from users",
    );
    expect(users[0]?.password_hash).toMatch(/^\$argon2id\$/);
    const { rows: sessions } = await client.query<{ token_hash: string }>(
      "select token_hash from sessions",
    );
    expect(sessions[0]?.token_hash).not.toBe(token);
  });

  it("rejects an address already taken, whatever its case", async () => {
    await register();
    const response = await register({ ...lea, email: "LEA@example.com" });
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ code: "EMAIL_TAKEN" });
  });

  it("rejects a password that is too short without echoing it in the error", async () => {
    const response = await register({ ...lea, password: "short" });
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ code: "INVALID_INPUT" });
    expect(response.body.details).toHaveProperty("password");
    expect(JSON.stringify(response.body)).not.toContain("short");
  });

  it("rate-limits sign-ups per IP address (SEC-06)", async () => {
    for (let index = 0; index < 5; index += 1) {
      await register({ ...lea, email: `player${index}@example.com` });
    }
    const response = await register({ ...lea, email: "one-too-many@example.com" });
    expect(response.status).toBe(429);
    expect(response.body).toMatchObject({ code: "TOO_MANY_ATTEMPTS" });
    expect(response.headers["retry-after"]).toBe("3600");
  });
});

describe("POST /auth/login", () => {
  beforeEach(async () => {
    await register();
  });

  it("opens a session with the right password", async () => {
    const response = await login({ email: " LEA@example.com", password: lea.password });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ email: "lea@example.com", displayName: "Léa" });
    const account = await me(sessionCookie(response));
    expect(account.status).toBe(200);
  });

  it("gives the same response for a wrong password and an unknown address", async () => {
    const wrongPassword = await login({ email: lea.email, password: "not the right password" });
    const unknownEmail = await login({ email: "unknown@example.com", password: lea.password });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
    expect(wrongPassword.body).toMatchObject({ code: "INVALID_CREDENTIALS" });
    expect(wrongPassword.headers["set-cookie"]).toBeUndefined();
  });

  it("blocks the address after 10 failures, then frees it after 15 minutes (SEC-06)", async () => {
    for (let index = 0; index < 10; index += 1) {
      await login({ email: lea.email, password: "not the right password" });
    }
    const blocked = await login({ email: lea.email, password: lea.password });
    expect(blocked.status).toBe(429);
    expect(blocked.headers["retry-after"]).toBe("900");

    clock.now += 15 * 60 * 1000;
    expect((await login({ email: lea.email, password: lea.password })).status).toBe(200);
  });

  it("blocks an IP address that tries too many accounts", async () => {
    for (let index = 0; index < 30; index += 1) {
      await login({ email: `target${index}@example.com`, password: lea.password });
    }
    expect((await login({ email: lea.email, password: lea.password })).status).toBe(429);
  });
});

describe("GET /auth/me and POST /auth/logout", () => {
  it("rejects a request without a session or with an unknown token", async () => {
    expect((await me()).body).toMatchObject({ code: "UNAUTHENTICATED" });
    expect((await me("epiquest_session=made-up")).status).toBe(401);
  });

  it("rejects an expired session", async () => {
    const cookie = sessionCookie(await register());
    clock.now += SESSION_DURATION_MS;
    expect((await me(cookie)).status).toBe(401);
  });

  it("closes the session and clears the cookie", async () => {
    const cookie = sessionCookie(await register());
    const response = await http().post("/auth/logout").set("Cookie", cookie);
    expect(response.status).toBe(204);
    expect(String(response.headers["set-cookie"])).toMatch(
      /epiquest_session=;.*Expires=Thu, 01 Jan 1970/,
    );
    expect((await me(cookie)).status).toBe(401);
  });

  it("accepts a sign-out without a session", async () => {
    expect((await http().post("/auth/logout")).status).toBe(204);
  });
});

describe("Sessions of the mobile app", () => {
  const bearer = (token: string) => http().get("/auth/me").set("Authorization", `Bearer ${token}`);

  it("returns the token without setting a cookie, then accepts it as a bearer token", async () => {
    const created = await http().post("/auth/app/register").send(lea);
    expect(created.status).toBe(201);
    expect(created.headers["set-cookie"]).toBeUndefined();
    expect(created.body.account.email).toBe("lea@example.com");
    expect((await bearer(created.body.token)).body).toEqual(created.body.account);

    const opened = await http()
      .post("/auth/app/login")
      .send({ email: lea.email, password: lea.password });
    expect(opened.status).toBe(200);
    expect(opened.headers["set-cookie"]).toBeUndefined();
    expect((await bearer(opened.body.token)).status).toBe(200);
  });

  it("closes the session of the bearer token only", async () => {
    const { token } = (await http().post("/auth/app/register").send(lea)).body;
    const web = sessionCookie(await login({ email: lea.email, password: lea.password }));
    await http().post("/auth/logout").set("Authorization", `Bearer ${token}`).expect(204);
    expect((await bearer(token)).status).toBe(401);
    expect((await me(web)).status).toBe(200);
  });

  it("counts its attempts with the web's (SEC-06)", async () => {
    await register();
    const wrong = { email: lea.email, password: "not the password" };
    let last = await login(wrong);
    for (let attempt = 0; attempt < 20 && last.status === 401; attempt++) last = await login(wrong);
    expect(last.status).toBe(429);
    expect((await http().post("/auth/app/login").send(wrong)).status).toBe(429);
  });

  it("never returns the token to the web app", async () => {
    expect((await register()).body).not.toHaveProperty("token");
  });
});
