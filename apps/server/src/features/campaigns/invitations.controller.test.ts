import {
  campaignSchema,
  formatInviteCode,
  invitationPreviewSchema,
  type Campaign,
} from "@epiquest/schemas";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AttemptLimiter } from "../../shared/rate-limit/attempt-limiter.js";
import type { CampaignLimiters } from "./campaign-limits.js";
import { startCampaignsTestApp, type CampaignsTestApp } from "./campaigns.test-app.js";

type User = { id: string; cookie: string };

let test: CampaignsTestApp;
let gm: User;
let lea: User;
let tom: User;

/** Limiters on a clock that the tests move by hand. */
const clock = { now: 0 };
const limiters: CampaignLimiters = {
  wrongCodePerIp: new AttemptLimiter({ max: 10, windowMs: 15 * 60_000 }, () => clock.now),
  wrongCodePerUser: new AttemptLimiter({ max: 5, windowMs: 15 * 60_000 }, () => clock.now),
};

beforeAll(async () => {
  test = await startCampaignsTestApp(limiters);
}, 60_000);

afterAll(async () => {
  await test.close();
});

beforeEach(async () => {
  // A new window for every test: the limits only count within one.
  clock.now += 60 * 60_000;
  await test.client.exec("delete from campaigns; delete from users;");
  gm = await test.signUp("Morgane");
  lea = await test.signUp("Léa");
  tom = await test.signUp("Tom");
});

const http = () => test.http();
const as = (user: User) => ({
  get: (path: string) => http().get(path).set("Cookie", user.cookie),
  post: (path: string, body?: object) => http().post(path).set("Cookie", user.cookie).send(body),
  delete: (path: string) => http().delete(path).set("Cookie", user.cookie),
});

async function createGame(body: object = { name: "La Mine perdue", maxPlayers: 2 }) {
  return (await as(gm).post("/campaigns", body).expect(201)).body as Campaign & {
    inviteCode: string;
  };
}

describe("GET /invitations/:code", () => {
  it("shows the game to a visitor without a session", async () => {
    const game = await createGame();
    const preview = (await http().get(`/invitations/${game.inviteCode}`).expect(200)).body;
    expect(invitationPreviewSchema.safeParse(preview).success).toBe(true);
    expect(preview).toEqual({
      name: "La Mine perdue",
      gmName: "Morgane",
      playerCount: 0,
      maxPlayers: 2,
      status: "open",
      campaignId: null,
    });
    expect(JSON.stringify(preview)).not.toContain("@example.com");
  });

  it("accepts the code as people type it", async () => {
    const game = await createGame();
    const typed = formatInviteCode(game.inviteCode).toLowerCase();
    await http().get(`/invitations/${typed}`).expect(200);
  });

  it("tells a member they are already in, with the game to open", async () => {
    const game = await createGame();
    const preview = (await as(gm).get(`/invitations/${game.inviteCode}`).expect(200)).body;
    expect(preview).toMatchObject({ status: "member", campaignId: game.id });
  });

  it("tells when the game is full", async () => {
    const game = await createGame({ name: "Petite", maxPlayers: 1 });
    await as(lea).post(`/invitations/${game.inviteCode}/join`).expect(200);
    const preview = (await as(tom).get(`/invitations/${game.inviteCode}`).expect(200)).body;
    expect(preview).toMatchObject({ status: "full", playerCount: 1, campaignId: null });
  });

  it("answers 404 to an unknown or malformed code", async () => {
    for (const code of ["ABCDEFGH", "nope", "K7QM2XT0"]) {
      const response = await http().get(`/invitations/${code}`);
      expect(response.status).toBe(404);
      expect(response.body.code).toBe("INVITE_NOT_FOUND");
    }
  });
});

describe("POST /invitations/:code/join", () => {
  it("adds the account as a player and gives back the game", async () => {
    const game = await createGame();
    const joined = (await as(lea).post(`/invitations/${game.inviteCode}/join`).expect(200))
      .body as Campaign;
    expect(campaignSchema.safeParse(joined).success).toBe(true);
    expect(joined).toMatchObject({ id: game.id, myRole: "player", inviteCode: game.inviteCode });
    expect(joined.members.map((m) => [m.displayName, m.role])).toEqual([
      ["Morgane", "gm"],
      ["Léa", "player"],
    ]);
  });

  it("needs a session", async () => {
    const game = await createGame();
    const response = await http().post(`/invitations/${game.inviteCode}/join`);
    expect(response.status).toBe(401);
    expect(response.body.code).toBe("UNAUTHENTICATED");
  });

  it("gives the game back to a member, without adding them twice", async () => {
    const game = await createGame();
    await as(lea).post(`/invitations/${game.inviteCode}/join`).expect(200);
    const again = (await as(lea).post(`/invitations/${game.inviteCode}/join`).expect(200)).body;
    expect(again.members).toHaveLength(2);
    const asGm = (await as(gm).post(`/invitations/${game.inviteCode}/join`).expect(200)).body;
    expect(asGm.myRole).toBe("gm");
  });

  it("refuses a full game", async () => {
    const game = await createGame({ name: "Petite", maxPlayers: 1 });
    await as(lea).post(`/invitations/${game.inviteCode}/join`).expect(200);
    const response = await as(tom).post(`/invitations/${game.inviteCode}/join`);
    expect(response.status).toBe(409);
    expect(response.body.code).toBe("CAMPAIGN_FULL");
  });

  it("never lets two players take the last seat at the same time", async () => {
    const game = await createGame({ name: "Petite", maxPlayers: 1 });
    const results = await Promise.all(
      [lea, tom].map((user) => as(user).post(`/invitations/${game.inviteCode}/join`)),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const seen = (await as(gm).get(`/campaigns/${game.id}`)).body as Campaign;
    expect(seen.members).toHaveLength(2);
  });
});

describe("invite code (GM)", () => {
  it("lets every member see the code; a new code cuts off the old one", async () => {
    const game = await createGame();
    await as(lea).post(`/invitations/${game.inviteCode}/join`).expect(200);
    const renewed = (await as(gm).post(`/campaigns/${game.id}/invite-code`).expect(200))
      .body as Campaign;
    expect(renewed.inviteCode).toHaveLength(8);
    expect(renewed.inviteCode).not.toBe(game.inviteCode);
    expect((await as(lea).get(`/campaigns/${game.id}`)).body.inviteCode).toBe(renewed.inviteCode);
    expect((await as(tom).get(`/invitations/${game.inviteCode}`)).status).toBe(404);
    await as(tom).get(`/invitations/${renewed.inviteCode}`).expect(200);
  });

  it("closes invitations, then reopens them with a new code", async () => {
    const game = await createGame();
    const closed = (await as(gm).delete(`/campaigns/${game.id}/invite-code`).expect(200)).body;
    expect(closed.inviteCode).toBeNull();
    expect((await as(tom).post(`/invitations/${game.inviteCode}/join`)).status).toBe(404);
    const reopened = (await as(gm).post(`/campaigns/${game.id}/invite-code`).expect(200)).body;
    await as(tom).post(`/invitations/${reopened.inviteCode}/join`).expect(200);
  });

  it("refuses a player who tries to regenerate or close", async () => {
    const game = await createGame();
    await as(lea).post(`/invitations/${game.inviteCode}/join`).expect(200);
    expect((await as(lea).post(`/campaigns/${game.id}/invite-code`)).body.code).toBe("GM_ONLY");
    expect((await as(lea).delete(`/campaigns/${game.id}/invite-code`)).body.code).toBe("GM_ONLY");
  });
});

describe("blocked players", () => {
  it("removes and blocks a player; the code no longer lets them back in", async () => {
    const game = await createGame();
    await as(lea).post(`/invitations/${game.inviteCode}/join`).expect(200);
    const after = (await as(gm).post(`/campaigns/${game.id}/bans`, { userId: lea.id }).expect(200))
      .body as Campaign;
    expect(after.members).toHaveLength(1);
    expect(after.bans).toEqual([
      { userId: lea.id, displayName: "Léa", bannedAt: expect.any(String) },
    ]);

    const preview = (await as(lea).get(`/invitations/${game.inviteCode}`).expect(200)).body;
    expect(preview).toMatchObject({ status: "banned", campaignId: null });
    const response = await as(lea).post(`/invitations/${game.inviteCode}/join`);
    expect(response.status).toBe(403);
    expect(response.body.code).toBe("BANNED_FROM_CAMPAIGN");
  });

  it("lets a removed player without a block come back", async () => {
    const game = await createGame();
    await as(lea).post(`/invitations/${game.inviteCode}/join`).expect(200);
    await as(gm).delete(`/campaigns/${game.id}/members/${lea.id}`).expect(204);
    await as(lea).post(`/invitations/${game.inviteCode}/join`).expect(200);
  });

  it("unblocks a player, who can then join again", async () => {
    const game = await createGame();
    await as(lea).post(`/invitations/${game.inviteCode}/join`).expect(200);
    await as(gm).post(`/campaigns/${game.id}/bans`, { userId: lea.id }).expect(200);
    await as(gm).delete(`/campaigns/${game.id}/bans/${lea.id}`).expect(204);
    expect((await as(gm).get(`/campaigns/${game.id}`)).body.bans).toEqual([]);
    await as(lea).post(`/invitations/${game.inviteCode}/join`).expect(200);
    const again = await as(gm).delete(`/campaigns/${game.id}/bans/${lea.id}`);
    expect(again.status).toBe(404);
    expect(again.body.code).toBe("BAN_NOT_FOUND");
  });

  it("only blocks a player of the game, and only the GM may", async () => {
    const game = await createGame();
    await as(lea).post(`/invitations/${game.inviteCode}/join`).expect(200);
    expect((await as(gm).post(`/campaigns/${game.id}/bans`, { userId: tom.id })).body.code).toBe(
      "MEMBER_NOT_FOUND",
    );
    expect((await as(gm).post(`/campaigns/${game.id}/bans`, { userId: gm.id })).body.code).toBe(
      "MEMBER_NOT_FOUND",
    );
    expect((await as(lea).post(`/campaigns/${game.id}/bans`, { userId: lea.id })).body.code).toBe(
      "GM_ONLY",
    );
    expect((await as(lea).delete(`/campaigns/${game.id}/bans/${tom.id}`)).body.code).toBe(
      "GM_ONLY",
    );
  });
});

describe("wrong-code limit", () => {
  it("refuses an IP address after 10 wrong codes, even with the right one", async () => {
    const game = await createGame();
    for (let i = 0; i < 10; i += 1) await http().get("/invitations/ABCDEFGH").expect(404);
    const response = await http().get(`/invitations/${game.inviteCode}`);
    expect(response.status).toBe(429);
    expect(response.body.code).toBe("TOO_MANY_ATTEMPTS");
    expect(Number(response.headers["retry-after"])).toBeGreaterThan(0);
    clock.now += 15 * 60_000;
    await http().get(`/invitations/${game.inviteCode}`).expect(200);
  });

  it("refuses an account after 5 wrong codes", async () => {
    const game = await createGame();
    for (let i = 0; i < 5; i += 1) await as(lea).post("/invitations/ABCDEFGH/join").expect(404);
    expect((await as(lea).post(`/invitations/${game.inviteCode}/join`)).status).toBe(429);
    // The limit is on Léa's account: Tom, from the same address, may still join.
    await as(tom).post(`/invitations/${game.inviteCode}/join`).expect(200);
  });

  it("never counts valid codes", async () => {
    const game = await createGame();
    for (let i = 0; i < 12; i += 1) await http().get(`/invitations/${game.inviteCode}`).expect(200);
  });
});
