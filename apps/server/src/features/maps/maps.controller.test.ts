import { MAX_MAP_IMAGE_BYTES, type Campaign } from "@epiquest/schemas";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startCampaignsTestApp, type CampaignsTestApp } from "../campaigns/campaigns.test-app.js";
import { DEMO_CAMPAIGN_ID, DEMO_USERS } from "../table/campaign-membership.js";
import { MapsService } from "./maps.service.js";
import { solidImage } from "./test-images.js";

const base = `/campaigns/${DEMO_CAMPAIGN_ID}`;
const asGm = `?user=${DEMO_USERS.gameMaster}`;
const asPlayer = `?user=${DEMO_USERS.firstPlayer}`;

let test: CampaignsTestApp;
const http = () => test.http();

// Migrations on an embedded database: slow when every test file starts at once.
beforeAll(async () => {
  test = await startCampaignsTestApp(undefined, { withMaps: true });
}, 60_000);

afterAll(() => test.close());

describe("MapAccess, from the mobile app", () => {
  it("knows a member by the session token", async () => {
    const register = async (displayName: string) =>
      (
        await http()
          .post("/auth/app/register")
          .send({
            email: `${displayName.toLowerCase()}@example.com`,
            password: "correct horse battery",
            displayName,
          })
          .expect(201)
      ).body as { token: string };
    const nora = `Bearer ${(await register("Nora")).token}`;
    const stranger = `Bearer ${(await register("Theo")).token}`;
    const game = await http().post("/campaigns").set("Authorization", nora).send({ name: "Mine" });
    const maps = `/campaigns/${(game.body as Campaign).id}/maps`;
    const answer = async (authorization: string) =>
      (await http().get(maps).set("Authorization", authorization)).body as { code: string };
    expect(await answer(nora)).toEqual({ maps: [] });
    expect((await answer(stranger)).code).toBe("NOT_A_MEMBER");
    expect((await answer("Bearer nope")).code).toBe("UNAUTHENTICATED");
  });
});

describe("MapsController in the demo campaign", () => {
  const createMap = async (name = "Goblin Cave") =>
    (await http().post(`${base}/maps${asGm}`).send({ name, columns: 6, rows: 4 }).expect(201))
      .body as { id: string };

  it("creates an empty map, lists it without walls and reads it back", async () => {
    const { id } = await createMap();
    const list = await http().get(`${base}/maps${asGm}`).expect(200);
    expect(list.body.maps).toContainEqual(expect.objectContaining({ id, name: "Goblin Cave" }));
    expect(list.body.maps[0]).not.toHaveProperty("walls");
    const map = await http().get(`${base}/maps/${id}${asGm}`).expect(200);
    expect(map.body).toMatchObject({ columns: 6, rows: 4, walls: [], backgroundImageId: null });
  });

  it("saves walls and doors, and refuses a wall on the outer edge", async () => {
    const { id } = await createMap();
    const door = { orientation: "vertical", column: 2, row: 1, door: { isOpen: false } };
    const update = { name: "Crypt", columns: 6, rows: 4, walls: [door], backgroundImageId: null };
    const saved = await http().put(`${base}/maps/${id}${asGm}`).send(update).expect(200);
    expect(saved.body).toMatchObject({ name: "Crypt", walls: [door] });
    const edge = { ...update, walls: [{ orientation: "vertical", column: 0, row: 1 }] };
    const refused = await http().put(`${base}/maps/${id}${asGm}`).send(edge).expect(400);
    expect(refused.body.code).toBe("WALL_OUTSIDE_MAP");
  });

  it("deletes a map, then no longer finds it", async () => {
    const { id } = await createMap();
    await http().delete(`${base}/maps/${id}${asGm}`).expect(204);
    const missing = await http().get(`${base}/maps/${id}${asGm}`).expect(404);
    expect(missing.body.code).toBe("MAP_NOT_FOUND");
  });

  it("keeps the demo players and strangers out (SEC-07)", async () => {
    expect((await http().get(`${base}/maps${asPlayer}`).expect(403)).body.code).toBe("FORBIDDEN");
    expect((await http().get(`${base}/maps?user=stranger`).expect(403)).body.code).toBe(
      "NOT_A_MEMBER",
    );
    expect((await http().get(`${base}/maps`).expect(401)).body.code).toBe("UNAUTHENTICATED");
  });

  it("stores an uploaded image as WebP, serves it to the GM and links it to a map", async () => {
    const uploaded = await http()
      .post(`${base}/map-images${asGm}`)
      .attach("image", await solidImage(60, 40), "cave.png")
      .expect(201);
    expect(uploaded.body).toMatchObject({ width: 60, height: 40 });
    const image = await http()
      .get(`${base}/map-images/${uploaded.body.id}${asGm}`)
      .buffer(true)
      .expect(200);
    expect(image.headers["content-type"]).toBe("image/webp");

    const { id } = await createMap();
    const map = {
      name: "Cave",
      columns: 6,
      rows: 4,
      walls: [],
      backgroundImageId: uploaded.body.id,
    };
    await http().put(`${base}/maps/${id}${asGm}`).send(map).expect(200);
    const inUse = await http().delete(`${base}/map-images/${uploaded.body.id}${asGm}`).expect(409);
    expect(inUse.body.code).toBe("MAP_IMAGE_IN_USE");
  });

  it("keeps a picture the game table still shows, even once its map is deleted", async () => {
    const uploaded = await http()
      .post(`${base}/map-images${asGm}`)
      .attach("image", await solidImage(60, 40), "mill.png")
      .expect(201);
    const imageId = uploaded.body.id as string;
    const shown = new Set([imageId]);
    const stopChecking = test.app
      .get(MapsService)
      .addImageUseCheck((_campaignId, id) => Promise.resolve(shown.has(id)));

    const inUse = await http().delete(`${base}/map-images/${imageId}${asGm}`).expect(409);
    expect(inUse.body.code).toBe("MAP_IMAGE_IN_USE");
    shown.clear();
    await http().delete(`${base}/map-images/${imageId}${asGm}`).expect(204);
    stopChecking();
  });

  it("refuses a file that is not an image, even named like one (SEC-16)", async () => {
    const refused = await http()
      .post(`${base}/map-images${asGm}`)
      .attach("image", Buffer.from("<svg onload=alert(1)>"), "map.png")
      .expect(415);
    expect(refused.body.code).toBe("UNSUPPORTED_MAP_IMAGE");
  });

  it("refuses a file over the size limit while receiving it", async () => {
    const refused = await http()
      .post(`${base}/map-images${asGm}`)
      .attach("image", Buffer.alloc(MAX_MAP_IMAGE_BYTES + 1), "huge.png")
      .expect(413);
    expect(refused.body.code).toBe("MAP_IMAGE_TOO_LARGE");
  });

  it("checks who sends a picture before reading it", async () => {
    const huge = Buffer.alloc(MAX_MAP_IMAGE_BYTES + 1);
    const anonymous = await http().post(`${base}/map-images`).attach("image", huge, "huge.png");
    expect(anonymous.status).toBe(401);
    const player = await http()
      .post(`${base}/map-images${asPlayer}`)
      .attach("image", huge, "huge.png");
    expect(player.body.code).toBe("FORBIDDEN");
  });

  it("refuses a campaign address that is not an identifier", async () => {
    await http().get(`/campaigns/not-a-uuid/maps${asGm}`).expect(400);
  });

  it("refuses an image of another campaign as a map background", async () => {
    const { id } = await createMap();
    const map = {
      name: "Cave",
      columns: 6,
      rows: 4,
      walls: [],
      backgroundImageId: "11111111-1111-4111-8111-111111111111",
    };
    const refused = await http().put(`${base}/maps/${id}${asGm}`).send(map).expect(404);
    expect(refused.body.code).toBe("MAP_IMAGE_NOT_FOUND");
  });
});

describe("MapsController in a game", () => {
  let gm: { id: string; cookie: string };
  let player: { id: string; cookie: string };
  let stranger: { id: string; cookie: string };
  let game: Campaign;

  beforeAll(async () => {
    gm = await test.signUp("Morgane");
    player = await test.signUp("Léa");
    stranger = await test.signUp("Tom");
    game = (await http().post("/campaigns").set("Cookie", gm.cookie).send({ name: "Mine" }))
      .body as Campaign;
    await test.client.query(
      "insert into campaign_members (campaign_id, user_id, role) values ($1, $2, 'player')",
      [game.id, player.id],
    );
  });

  const maps = () => `/campaigns/${game.id}/maps`;

  it("lets the signed-in GM draw maps", async () => {
    const created = await http()
      .post(maps())
      .set("Cookie", gm.cookie)
      .send({ name: "Mine entrance", columns: 8, rows: 6 })
      .expect(201);
    expect(created.body).toMatchObject({ campaignId: game.id, name: "Mine entrance" });
    const list = await http().get(maps()).set("Cookie", gm.cookie).expect(200);
    expect(list.body.maps).toHaveLength(1);
  });

  it("keeps the players, strangers and the signed-out out", async () => {
    const asPlayerOfGame = await http().get(maps()).set("Cookie", player.cookie).expect(403);
    expect(asPlayerOfGame.body.code).toBe("FORBIDDEN");
    const asStranger = await http().get(maps()).set("Cookie", stranger.cookie).expect(403);
    expect(asStranger.body.code).toBe("NOT_A_MEMBER");
    expect((await http().get(maps()).expect(401)).body.code).toBe("UNAUTHENTICATED");
  });

  it("ignores the demo users outside the demo campaign", async () => {
    const response = await http().get(`${maps()}${asGm}`).expect(401);
    expect(response.body.code).toBe("UNAUTHENTICATED");
  });

  it("deletes the game's maps and pictures with the game", async () => {
    await http()
      .post(`/campaigns/${game.id}/map-images`)
      .set("Cookie", gm.cookie)
      .attach("image", await solidImage(20, 20), "mine.png")
      .expect(201);
    await http().delete(`/campaigns/${game.id}`).set("Cookie", gm.cookie).expect(204);
    await expect
      .poll(async () => {
        const left = await test.client.query<{ total: number }>(
          "select (select count(*) from maps where campaign_id = $1)::int + (select count(*) from map_images where campaign_id = $1)::int as total",
          [game.id],
        );
        return left.rows[0]?.total;
      })
      .toBe(0);
  });
});
