import { PGlite } from "@electric-sql/pglite";
import { importSrd, migrationsFolder, schema } from "@epiquest/db";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { RandomModule, ROLL_DIE } from "../../shared/random/random.module.js";
import { APP_CONFIG } from "../../shared/config/config.module.js";
import type { AppConfig } from "../../shared/config/config.js";
import { AUTH_DATABASE } from "../auth/auth-database.js";
import { PASSWORD_HASHER, type PasswordHasher } from "../auth/password-hasher.js";
import { SRD_DATABASE } from "../srd/srd.service.js";
import { CHARACTER_DATABASE } from "./character-database.js";
import { CharactersModule } from "./characters.module.js";

const config: AppConfig = {
  port: 3000,
  webOrigin: "http://localhost:3001",
  databaseUrl: "",
  secureCookies: true,
};

/** Hashing is not what these tests check: a fast stand-in keeps them quick. */
const plainHasher: PasswordHasher = {
  hash: (password) => Promise.resolve(`plain:${password}`),
  verify: (hash, password) => Promise.resolve(hash === `plain:${password}`),
};

export interface TestApp {
  app: INestApplication;
  /** Requests of a signed-in account, which owns the characters it creates. */
  http: () => ReturnType<typeof request.agent>;
  /** Requests of a visitor without an account. */
  visitor: () => ReturnType<typeof request>;
  /** Creates another account and returns its requests. */
  signUp: (displayName: string) => Promise<() => ReturnType<typeof request.agent>>;
  close: () => Promise<void>;
}

/**
 * Test application: migrated PGlite database, full SRD imported, characters module, and an account
 * signed in (`http`).
 */
export async function createTestApp(
  rollDie: (sides: number) => number = () => 4,
): Promise<TestApp> {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder });
  await importSrd(db);
  const moduleRef = await Test.createTestingModule({ imports: [CharactersModule, RandomModule] })
    .overrideProvider(ROLL_DIE)
    .useValue(rollDie)
    .overrideProvider(SRD_DATABASE)
    .useValue(db)
    .overrideProvider(CHARACTER_DATABASE)
    .useValue(db)
    .overrideProvider(AUTH_DATABASE)
    .useValue(db)
    .overrideProvider(PASSWORD_HASHER)
    .useValue(plainHasher)
    // The shared database connection is never used: each feature's token is overridden above.
    .useMocker((token) => (token === APP_CONFIG ? config : undefined))
    .compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  const visitor = () => request(app.getHttpServer());
  let accounts = 0;
  async function signUp(displayName: string) {
    accounts += 1;
    const response = await visitor()
      .post("/auth/register")
      .send({
        email: `user${accounts}@example.com`,
        displayName,
        password: "correct horse battery",
      })
      .expect(201);
    const cookies = ([] as string[]).concat(response.headers["set-cookie"] ?? []);
    const cookie = cookies.find((value) => value.startsWith("epiquest_session="))?.split(";")[0];
    if (!cookie) throw new Error("No session cookie");
    return () => request.agent(app.getHttpServer()).set("Cookie", cookie);
  }
  return {
    app,
    http: await signUp("Morgane"),
    visitor,
    signUp,
    close: async () => {
      await app.close();
      await client.close();
    },
  };
}
