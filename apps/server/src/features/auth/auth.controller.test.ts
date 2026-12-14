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
/** Horloge commune aux sessions et aux limiteurs : chaque test peut l'avancer. */
const clock = { now: Date.parse("2026-12-14T10:00:00Z") };
const newLimiters = () => createAuthLimiters(() => clock.now);
/** Objet injecté une seule fois : chaque test remplace ses compteurs par des neufs. */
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

/** Cookie de session posé par une réponse (`epiquest_session=...`), sans ses attributs. */
function sessionCookie(response: request.Response): string {
  const cookies = ([] as string[]).concat(response.headers["set-cookie"] ?? []);
  const cookie = cookies.find((value) => value.startsWith("epiquest_session="));
  if (!cookie) throw new Error("Pas de cookie de session dans la réponse");
  return cookie.split(";")[0] ?? "";
}

const register = (body: object = lea) => http().post("/auth/register").send(body);
const login = (body: object) => http().post("/auth/login").send(body);
const me = (cookie?: string) => {
  const call = http().get("/auth/me");
  return cookie === undefined ? call : call.set("Cookie", cookie);
};

describe("POST /auth/register", () => {
  it("crée le compte, ouvre la session et ne renvoie jamais le mot de passe", async () => {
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

  it("pose un cookie de session HttpOnly, Secure et SameSite=Lax (SEC-05)", async () => {
    const cookie = String((await register()).headers["set-cookie"]);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/Secure/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).toMatch(/Max-Age=2592000/);
  });

  it("ne garde que l'empreinte argon2id du mot de passe et du jeton (SEC-04)", async () => {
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

  it("refuse une adresse déjà prise, quelle que soit la casse", async () => {
    await register();
    const response = await register({ ...lea, email: "LEA@example.com" });
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ code: "EMAIL_TAKEN" });
  });

  it("refuse un mot de passe trop court sans le recopier dans l'erreur", async () => {
    const response = await register({ ...lea, password: "court" });
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ code: "INVALID_INPUT" });
    expect(response.body.details).toHaveProperty("password");
    expect(JSON.stringify(response.body)).not.toContain("court");
  });

  it("limite les inscriptions par adresse IP (SEC-06)", async () => {
    for (let index = 0; index < 5; index += 1) {
      await register({ ...lea, email: `joueur${index}@example.com` });
    }
    const response = await register({ ...lea, email: "un-de-trop@example.com" });
    expect(response.status).toBe(429);
    expect(response.body).toMatchObject({ code: "TOO_MANY_ATTEMPTS" });
    expect(response.headers["retry-after"]).toBe("3600");
  });
});

describe("POST /auth/login", () => {
  beforeEach(async () => {
    await register();
  });

  it("ouvre une session avec le bon mot de passe", async () => {
    const response = await login({ email: " LEA@example.com", password: lea.password });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ email: "lea@example.com", displayName: "Léa" });
    const account = await me(sessionCookie(response));
    expect(account.status).toBe(200);
  });

  it("fait la même réponse pour un mauvais mot de passe et une adresse inconnue", async () => {
    const wrongPassword = await login({ email: lea.email, password: "pas le bon mot de passe" });
    const unknownEmail = await login({ email: "inconnu@example.com", password: lea.password });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
    expect(wrongPassword.body).toMatchObject({ code: "INVALID_CREDENTIALS" });
    expect(wrongPassword.headers["set-cookie"]).toBeUndefined();
  });

  it("bloque l'adresse après 10 échecs, puis la libère au bout de 15 minutes (SEC-06)", async () => {
    for (let index = 0; index < 10; index += 1) {
      await login({ email: lea.email, password: "pas le bon mot de passe" });
    }
    const blocked = await login({ email: lea.email, password: lea.password });
    expect(blocked.status).toBe(429);
    expect(blocked.headers["retry-after"]).toBe("900");

    clock.now += 15 * 60 * 1000;
    expect((await login({ email: lea.email, password: lea.password })).status).toBe(200);
  });

  it("bloque une adresse IP qui essaie trop de comptes", async () => {
    for (let index = 0; index < 30; index += 1) {
      await login({ email: `cible${index}@example.com`, password: lea.password });
    }
    expect((await login({ email: lea.email, password: lea.password })).status).toBe(429);
  });
});

describe("GET /auth/me et POST /auth/logout", () => {
  it("refuse une requête sans session ou avec un jeton inconnu", async () => {
    expect((await me()).body).toMatchObject({ code: "UNAUTHENTICATED" });
    expect((await me("epiquest_session=invente")).status).toBe(401);
  });

  it("refuse une session expirée", async () => {
    const cookie = sessionCookie(await register());
    clock.now += SESSION_DURATION_MS;
    expect((await me(cookie)).status).toBe(401);
  });

  it("ferme la session et efface le cookie", async () => {
    const cookie = sessionCookie(await register());
    const response = await http().post("/auth/logout").set("Cookie", cookie);
    expect(response.status).toBe(204);
    expect(String(response.headers["set-cookie"])).toMatch(
      /epiquest_session=;.*Expires=Thu, 01 Jan 1970/,
    );
    expect((await me(cookie)).status).toBe(401);
  });

  it("accepte une déconnexion sans session", async () => {
    expect((await http().post("/auth/logout")).status).toBe(204);
  });
});
