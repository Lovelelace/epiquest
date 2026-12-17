import { PGlite } from "@electric-sql/pglite";
import { migrationsFolder, schema } from "@epiquest/db";
import type { INestApplication } from "@nestjs/common";
import { IoAdapter } from "@nestjs/platform-socket.io";
import { Test } from "@nestjs/testing";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { AddressInfo } from "node:net";
import request from "supertest";
import { APP_CONFIG } from "../../shared/config/config.module.js";
import type { AppConfig } from "../../shared/config/config.js";
import { DATABASE } from "../../shared/database/database.module.js";
import { AttemptLimiter } from "../../shared/rate-limit/attempt-limiter.js";
import { AUTH_DATABASE } from "../auth/auth-database.js";
import { AUTH_LIMITERS, type AuthLimiters } from "../auth/auth-limits.js";
import { PASSWORD_HASHER, type PasswordHasher } from "../auth/password-hasher.js";
import { CAMPAIGN_LIMITERS, type CampaignLimiters } from "./campaign-limits.js";
import { CAMPAIGNS_DATABASE } from "./campaigns-database.js";
import { CampaignsModule } from "./campaigns.module.js";
import { MapsModule } from "../maps/maps.module.js";
import { TableModule } from "../table/table.module.js";
import { InMemoryTableStateStore } from "../table/table-state.store.js";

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

/** Many accounts are created from the same address: no limit here, the auth tests cover it. */
const unlimited = () => new AttemptLimiter({ max: Number.MAX_SAFE_INTEGER, windowMs: 1000 });
const noLimits: AuthLimiters = {
  loginPerEmail: unlimited(),
  loginPerIp: unlimited(),
  registerPerIp: unlimited(),
};

export interface CampaignsTestApp {
  app: INestApplication;
  client: PGlite;
  http: () => ReturnType<typeof request>;
  /** Base address of the listening app, for Socket.IO clients. */
  url: string;
  /** Creates an account and returns its identifier and session cookie. */
  signUp: (displayName: string) => Promise<{ id: string; cookie: string }>;
  close: () => Promise<void>;
}

/**
 * Games module on an embedded PostgreSQL (PGlite), with real accounts and sessions. Invite codes
 * are not limited unless the test gives its own limiters.
 */
export async function startCampaignsTestApp(
  limiters: CampaignLimiters = { wrongCodePerIp: unlimited(), wrongCodePerUser: unlimited() },
  { withTable = false, withMaps = false }: { withTable?: boolean; withMaps?: boolean } = {},
): Promise<CampaignsTestApp> {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder });
  // The table, when asked, keeps its states in memory, with stand-in character sheets.
  const table = TableModule.withSheets(
    { find: () => Promise.resolve(null), changeHitPoints: () => Promise.resolve() },
    new InMemoryTableStateStore([]),
    { withGames: true },
  );
  const moduleRef = await Test.createTestingModule({
    imports: [CampaignsModule, ...(withTable ? [table] : []), ...(withMaps ? [MapsModule] : [])],
  })
    .overrideProvider(AUTH_DATABASE)
    .useValue(db)
    .overrideProvider(CAMPAIGNS_DATABASE)
    .useValue(db)
    .overrideProvider(PASSWORD_HASHER)
    .useValue(plainHasher)
    .overrideProvider(AUTH_LIMITERS)
    .useValue(noLimits)
    .overrideProvider(CAMPAIGN_LIMITERS)
    .useValue(limiters)
    // The shared database connection is never used: each feature's token is overridden above.
    .useMocker((token) => (token === APP_CONFIG ? config : token === DATABASE ? { db } : undefined))
    .compile();
  const app = moduleRef.createNestApplication();
  app.useWebSocketAdapter(new IoAdapter(app));
  await app.listen(0);
  const http = () => request(app.getHttpServer());
  let accounts = 0;
  const { port } = app.getHttpServer().address() as AddressInfo;
  return {
    app,
    client,
    http,
    url: `http://localhost:${port}`,
    async signUp(displayName) {
      accounts += 1;
      const response = await http()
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
      return { id: (response.body as { id: string }).id, cookie };
    },
    async close() {
      await app.close();
      await client.close();
    },
  };
}
