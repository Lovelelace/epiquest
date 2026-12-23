import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { DEMO_CAMPAIGN_ID, DEMO_USERS } from "./campaign-membership.js";
import { MapAccess } from "../maps/map-access.js";
import { MapsService } from "../maps/maps.service.js";
import { createDemoTableState } from "./demo-table.js";
import { TableBackgroundController } from "./table-background.controller.js";
import { backgroundVersion } from "./table-maps.js";
import { InMemoryTableStateStore, TABLE_STATE_STORE } from "./table-state.store.js";

const IMAGE_ID = "8b3e3d9a-5e3c-4f77-9b2a-3c4d5e6f7081";
const MASKED = Buffer.from("RIFF0000WEBPmasked");
const route = `/campaigns/${DEMO_CAMPAIGN_ID}/table/background`;

describe("TableBackgroundController", () => {
  const demo = createDemoTableState();
  const state = { ...demo, map: { ...demo.map, backgroundImageId: IMAGE_ID } };
  const maskedBackground = vi.fn(() => Promise.resolve(MASKED));
  const maps = new MapsService({} as never);
  maps.maskedBackground = maskedBackground;
  const noAccount = { optionalAccountForCookies: () => Promise.resolve(null) };
  const access = new MapAccess(noAccount as never, {} as never);
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [TableBackgroundController],
      providers: [
        { provide: TABLE_STATE_STORE, useValue: new InMemoryTableStateStore([state]) },
        { provide: MapsService, useValue: maps },
        { provide: MapAccess, useValue: access },
      ],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    await app.init();
  });

  afterAll(() => app.close());

  it("gives a player the image masked for the revealed cells of the table", async () => {
    const response = await request(app.getHttpServer())
      .get(`${route}?user=${DEMO_USERS.firstPlayer}`)
      .buffer(true)
      .expect(200);
    expect(response.headers["content-type"]).toBe("image/webp");
    expect(Buffer.from(response.body as Buffer)).toEqual(MASKED);
    expect(maskedBackground).toHaveBeenCalledWith(
      DEMO_CAMPAIGN_ID,
      IMAGE_ID,
      state.map,
      state.revealedCells,
      backgroundVersion(state.map, state.revealedCells),
    );
  });

  it("refuses someone outside the campaign", async () => {
    const response = await request(app.getHttpServer()).get(`${route}?user=stranger`).expect(403);
    expect(response.body.code).toBe("NOT_A_MEMBER");
  });

  it("asks a real game's players to sign in, whatever the address says", async () => {
    const otherGame = "0b7e2a3c-1d4f-4a5b-8c6d-7e8f9a0b1c2d";
    const response = await request(app.getHttpServer())
      .get(`/campaigns/${otherGame}/table/background?user=${DEMO_USERS.gameMaster}`)
      .expect(401);
    expect(response.body.code).toBe("UNAUTHENTICATED");
  });
});
