import { campaignSchema, campaignSummarySchema, type Campaign } from "@epiquest/schemas";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { INVITE_CODE_ALPHABET as INVITE_ALPHABET, INVITE_CODE_LENGTH } from "@epiquest/schemas";
import { startCampaignsTestApp, type CampaignsTestApp } from "./campaigns.test-app.js";

let test: CampaignsTestApp;
let gm: { id: string; cookie: string };
let lea: { id: string; cookie: string };
let tom: { id: string; cookie: string };

beforeAll(async () => {
  test = await startCampaignsTestApp();
}, 60_000);

afterAll(async () => {
  await test.close();
});

beforeEach(async () => {
  await test.client.exec("delete from campaigns; delete from users;");
  gm = await test.signUp("Morgane");
  lea = await test.signUp("Léa");
  tom = await test.signUp("Tom");
});

const http = () => test.http();
const as = (user: { cookie: string }) => ({
  get: (path: string) => http().get(path).set("Cookie", user.cookie),
  post: (path: string, body?: object) => http().post(path).set("Cookie", user.cookie).send(body),
  patch: (path: string, body: object) => http().patch(path).set("Cookie", user.cookie).send(body),
  delete: (path: string) => http().delete(path).set("Cookie", user.cookie),
});

/** Adds a player straight into the database (the invitations come in their own tests). */
async function addPlayer(campaignId: string, userId: string) {
  await test.client.query(
    "insert into campaign_members (campaign_id, user_id, role) values ($1, $2, 'player')",
    [campaignId, userId],
  );
}

async function createGame(body: object = { name: "La Mine perdue" }): Promise<Campaign> {
  const response = await as(gm).post("/campaigns", body).expect(201);
  return response.body as Campaign;
}

describe("POST /campaigns", () => {
  it("creates a game whose creator is the GM, with default settings", async () => {
    const game = await createGame();
    expect(campaignSchema.safeParse(game).success).toBe(true);
    expect(game).toMatchObject({
      name: "La Mine perdue",
      description: "",
      maxPlayers: 5,
      playersMoveTokens: false,
      myRole: "gm",
      members: [{ userId: gm.id, displayName: "Morgane", role: "gm" }],
    });
    expect(game.inviteCode).toHaveLength(INVITE_CODE_LENGTH);
    expect([...game.inviteCode!].every((c) => INVITE_ALPHABET.includes(c))).toBe(true);
  });

  it("keeps the chosen settings", async () => {
    const game = await createGame({
      name: "  Les Ruines  ",
      description: "Une campagne courte.",
      maxPlayers: 3,
      playersMoveTokens: true,
    });
    expect(game).toMatchObject({
      name: "Les Ruines",
      description: "Une campagne courte.",
      maxPlayers: 3,
      playersMoveTokens: true,
    });
  });

  it("refuses invalid settings with the field in error", async () => {
    const response = await as(gm).post("/campaigns", { name: "", maxPlayers: 9 });
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ code: "INVALID_INPUT" });
    expect(Object.keys(response.body.details)).toEqual(
      expect.arrayContaining(["name", "maxPlayers"]),
    );
  });

  it("refuses a request without a session", async () => {
    const response = await http().post("/campaigns").send({ name: "X" });
    expect(response.status).toBe(401);
    expect(response.body.code).toBe("UNAUTHENTICATED");
  });

  it("gives each game its own invite code", async () => {
    const codes = new Set<string | null>();
    for (let i = 0; i < 5; i += 1)
      codes.add((await createGame({ name: `Partie ${i}` })).inviteCode);
    expect(codes.size).toBe(5);
  });
});

describe("GET /campaigns", () => {
  it("lists the user's games only, newest first, with their GM and player count", async () => {
    const first = await createGame({ name: "Première" });
    const second = await createGame({ name: "Seconde", maxPlayers: 4 });
    await addPlayer(second.id, lea.id);
    await as(tom).post("/campaigns", { name: "Celle de Tom" }).expect(201);

    const mine = (await as(gm).get("/campaigns").expect(200)).body;
    expect(campaignSummarySchema.array().safeParse(mine).success).toBe(true);
    expect(mine.map((game: { name: string }) => game.name)).toEqual(["Seconde", "Première"]);
    expect(mine[0]).toMatchObject({
      myRole: "gm",
      gmName: "Morgane",
      playerCount: 1,
      maxPlayers: 4,
    });

    const leas = (await as(lea).get("/campaigns").expect(200)).body;
    expect(leas).toEqual([expect.objectContaining({ id: second.id, myRole: "player" })]);
    expect(first.id).not.toBe(second.id);
  });

  it("returns an empty list for a user without games", async () => {
    expect((await as(lea).get("/campaigns").expect(200)).body).toEqual([]);
  });
});

describe("GET /campaigns/:id", () => {
  it("shows the game to a player, with the invite code but without the blocked players", async () => {
    const game = await createGame();
    await addPlayer(game.id, lea.id);
    const seen = (await as(lea).get(`/campaigns/${game.id}`).expect(200)).body as Campaign;
    expect(seen).toMatchObject({ myRole: "player", inviteCode: game.inviteCode, bans: null });
    expect(seen.members.map((m) => [m.displayName, m.role])).toEqual([
      ["Morgane", "gm"],
      ["Léa", "player"],
    ]);
    expect(JSON.stringify(seen)).not.toContain("@example.com");
  });

  it("answers 404 to a non-member, like for a game that does not exist", async () => {
    const game = await createGame();
    const hidden = await as(tom).get(`/campaigns/${game.id}`);
    const missing = await as(tom).get("/campaigns/00000000-0000-4000-8000-000000000000");
    const malformed = await as(tom).get("/campaigns/abc");
    for (const response of [hidden, missing, malformed]) {
      expect(response.status).toBe(404);
      expect(response.body.code).toBe("CAMPAIGN_NOT_FOUND");
    }
  });
});

describe("PATCH /campaigns/:id", () => {
  it("lets the GM change the settings", async () => {
    const game = await createGame();
    const changed = (
      await as(gm)
        .patch(`/campaigns/${game.id}`, {
          description: "Nouvelle description",
          playersMoveTokens: true,
        })
        .expect(200)
    ).body;
    expect(changed).toMatchObject({
      name: "La Mine perdue",
      description: "Nouvelle description",
      playersMoveTokens: true,
    });
  });

  it("refuses a player", async () => {
    const game = await createGame();
    await addPlayer(game.id, lea.id);
    const response = await as(lea).patch(`/campaigns/${game.id}`, { name: "Piratée" });
    expect(response.status).toBe(403);
    expect(response.body.code).toBe("GM_ONLY");
  });

  it("refuses an empty change or an unknown setting", async () => {
    const game = await createGame();
    expect((await as(gm).patch(`/campaigns/${game.id}`, {})).status).toBe(400);
    expect((await as(gm).patch(`/campaigns/${game.id}`, { inviteCode: "AAAAAAAA" })).status).toBe(
      400,
    );
  });

  it("refuses a player limit below the current players", async () => {
    const game = await createGame();
    await addPlayer(game.id, lea.id);
    await addPlayer(game.id, tom.id);
    const response = await as(gm).patch(`/campaigns/${game.id}`, { maxPlayers: 1 });
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({
      code: "MAX_PLAYERS_TOO_LOW",
      details: { playerCount: 2 },
    });
    await as(gm).patch(`/campaigns/${game.id}`, { maxPlayers: 2 }).expect(200);
  });
});

describe("DELETE /campaigns/:id", () => {
  it("lets the GM delete the game and its memberships", async () => {
    const game = await createGame();
    await addPlayer(game.id, lea.id);
    await as(gm).delete(`/campaigns/${game.id}`).expect(204);
    expect((await as(gm).get(`/campaigns/${game.id}`)).status).toBe(404);
    expect((await as(lea).get("/campaigns")).body).toEqual([]);
  });

  it("refuses a player", async () => {
    const game = await createGame();
    await addPlayer(game.id, lea.id);
    expect((await as(lea).delete(`/campaigns/${game.id}`)).status).toBe(403);
  });
});

describe("members", () => {
  it("lets the GM remove a player", async () => {
    const game = await createGame();
    await addPlayer(game.id, lea.id);
    await as(gm).delete(`/campaigns/${game.id}/members/${lea.id}`).expect(204);
    expect((await as(lea).get(`/campaigns/${game.id}`)).status).toBe(404);
  });

  it("lets a player leave, but not remove someone else", async () => {
    const game = await createGame();
    await addPlayer(game.id, lea.id);
    await addPlayer(game.id, tom.id);
    expect((await as(lea).delete(`/campaigns/${game.id}/members/${tom.id}`)).body.code).toBe(
      "GM_ONLY",
    );
    await as(lea).delete(`/campaigns/${game.id}/members/${lea.id}`).expect(204);
    expect((await as(gm).get(`/campaigns/${game.id}`)).body.members).toHaveLength(2);
  });

  it("keeps the GM from leaving", async () => {
    const game = await createGame();
    const response = await as(gm).delete(`/campaigns/${game.id}/members/${gm.id}`);
    expect(response.status).toBe(409);
    expect(response.body.code).toBe("GM_CANNOT_LEAVE");
  });

  it("answers 404 for someone who is not a member", async () => {
    const game = await createGame();
    const response = await as(gm).delete(`/campaigns/${game.id}/members/${tom.id}`);
    expect(response.status).toBe(404);
    expect(response.body.code).toBe("MEMBER_NOT_FOUND");
  });

  it("hands the GM role to a player; the former GM becomes a player", async () => {
    const game = await createGame();
    await addPlayer(game.id, lea.id);
    const after = (
      await as(gm).post(`/campaigns/${game.id}/transfer-gm`, { userId: lea.id }).expect(200)
    ).body as Campaign;
    expect(after).toMatchObject({ myRole: "player", bans: null });
    expect(after.members.map((m) => [m.displayName, m.role])).toEqual([
      ["Léa", "gm"],
      ["Morgane", "player"],
    ]);
    expect((await as(lea).get(`/campaigns/${game.id}`)).body.bans).toEqual([]);
    expect((await as(gm).patch(`/campaigns/${game.id}`, { name: "Non" })).status).toBe(403);
  });

  it("only hands the GM role to a player of the game", async () => {
    const game = await createGame();
    const response = await as(gm).post(`/campaigns/${game.id}/transfer-gm`, { userId: tom.id });
    expect(response.status).toBe(404);
    expect(response.body.code).toBe("MEMBER_NOT_FOUND");
  });

  it("keeps exactly one GM when two transfers are sent at the same time", async () => {
    const game = await createGame();
    await addPlayer(game.id, lea.id);
    await addPlayer(game.id, tom.id);
    const statuses = (
      await Promise.all([
        as(gm).post(`/campaigns/${game.id}/transfer-gm`, { userId: lea.id }),
        as(gm).post(`/campaigns/${game.id}/transfer-gm`, { userId: tom.id }),
      ])
    ).map((response) => response.status);
    expect(statuses.sort()).toEqual([200, 403]);
    const roles = await test.client.query<{ role: string }>(
      "select role from campaign_members where campaign_id = $1 and role = 'gm'",
      [game.id],
    );
    expect(roles.rows).toHaveLength(1);
  });

  it("never lets a game have two GMs, even when written straight in the database", async () => {
    const game = await createGame();
    await expect(
      test.client.query(
        "insert into campaign_members (campaign_id, user_id, role) values ($1, $2, 'gm')",
        [game.id, lea.id],
      ),
    ).rejects.toThrow();
  });
});
