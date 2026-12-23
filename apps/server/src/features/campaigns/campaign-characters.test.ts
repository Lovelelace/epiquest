import {
  LOBBY_EVENTS,
  LOBBY_NAMESPACE,
  TABLE_EVENTS,
  type Campaign,
  type Character,
  type TableState,
} from "@epiquest/schemas";
import { io, type Socket } from "socket.io-client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { emitWithAck, nextMessage } from "../table/table.test-helpers.js";
import { draftWith, WIZARD_CHOICES } from "../characters/test-characters.js";
import { startCampaignsTestApp, type CampaignsTestApp } from "./campaigns.test-app.js";

type User = { id: string; cookie: string };

/** Characters that players bring to a game: chosen in the lobby, read there, played at the table. */
describe("Characters of a game", () => {
  let test: CampaignsTestApp;
  let gm: User;
  let lea: User;
  let tom: User;
  let stranger: User;
  let game: Campaign;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    test = await startCampaignsTestApp(undefined, { withTable: true, withSrd: true });
  }, 120_000);

  afterAll(async () => {
    await test.close();
  });

  const as = (user: User) => ({
    get: (path: string) => test.http().get(path).set("Cookie", user.cookie),
    post: (path: string) => test.http().post(path).set("Cookie", user.cookie),
    patch: (path: string) => test.http().patch(path).set("Cookie", user.cookie),
    put: (path: string) => test.http().put(path).set("Cookie", user.cookie),
    delete: (path: string) => test.http().delete(path).set("Cookie", user.cookie),
  });

  async function newGame(...players: User[]): Promise<Campaign> {
    const { body } = await as(gm).post("/campaigns").send({ name: "La Mine" }).expect(201);
    for (const player of players) await as(player).post(`/invitations/${body.inviteCode}/join`);
    return body as Campaign;
  }

  async function newCharacter(user: User, name: string): Promise<string> {
    const draftId = await draftWith({ http: () => as(user) }, { ...WIZARD_CHOICES, name });
    const { body } = await as(user).post(`/character-drafts/${draftId}/character`).expect(201);
    return (body as Character).id;
  }

  const choose = (user: User, characterId: string | null, campaign = game) =>
    as(user).put(`/campaigns/${campaign.id}/character`).send({ characterId });

  const memberOf = (campaign: Campaign, user: User) =>
    campaign.members.find((member) => member.userId === user.id);

  beforeEach(async () => {
    await test.client.exec("delete from campaigns; delete from users;");
    gm = await test.signUp("Morgane");
    lea = await test.signUp("Léa");
    tom = await test.signUp("Tom");
    stranger = await test.signUp("Zoé");
    game = await newGame(lea, tom);
  });

  afterEach(() => {
    for (const socket of sockets.splice(0)) socket.disconnect();
  });

  it("lets a player bring one of their characters, change it and take it back", async () => {
    const elara = await newCharacter(lea, "Elara");
    const mira = await newCharacter(lea, "Mira");
    await choose(lea, elara).expect(200);
    const seenByTom = (await as(tom).get(`/campaigns/${game.id}`)).body as Campaign;
    expect(memberOf(seenByTom, lea)?.character).toEqual({
      id: elara,
      name: "Elara",
      level: 1,
      species: { slug: "high-elf", name: "High Elf" },
      class: { slug: "wizard", name: "Wizard" },
    });
    expect(memberOf((await choose(lea, mira)).body as Campaign, lea)?.character?.name).toBe("Mira");
    expect(memberOf((await choose(lea, null)).body as Campaign, lea)?.character).toBeNull();
  });

  it("refuses someone else's character, the GM's, and one already in another game", async () => {
    const elara = await newCharacter(lea, "Elara");
    expect((await choose(tom, elara)).body.code).toBe("CHARACTER_NOT_FOUND");
    const gms = await newCharacter(gm, "Strahd");
    expect((await choose(gm, gms)).body.code).toBe("GM_HAS_NO_CHARACTER");
    expect((await choose(stranger, null)).body.code).toBe("CAMPAIGN_NOT_FOUND");
    await choose(lea, elara).expect(200);
    const second = await newGame(lea);
    const refused = await choose(lea, elara, second);
    expect([refused.status, refused.body.code]).toEqual([409, "CHARACTER_IN_ANOTHER_GAME"]);
  });

  it("frees the character when its player leaves the game or becomes its GM", async () => {
    const elara = await newCharacter(lea, "Elara");
    await choose(lea, elara).expect(200);
    await as(lea).delete(`/campaigns/${game.id}/members/${lea.id}`).expect(204);
    const second = await newGame(lea);
    await choose(lea, elara, second).expect(200);
    await as(gm).post(`/campaigns/${second.id}/transfer-gm`).send({ userId: lea.id }).expect(200);
    const { body } = await as(lea).get(`/campaigns/${second.id}`);
    expect(memberOf(body as Campaign, lea)?.character).toBeNull();
  });

  it("shows the sheet to every member of the game, without the player's notes", async () => {
    const elara = await newCharacter(lea, "Elara");
    await as(lea).post(`/characters/${elara}/actions`).send({ type: "notes", notes: "My secret" });
    const path = `/campaigns/${game.id}/members/${lea.id}/character`;
    expect((await as(tom).get(path)).body.code).toBe("NO_CHARACTER_CHOSEN");
    await choose(lea, elara).expect(200);
    for (const member of [gm, tom]) {
      const { body } = await as(member).get(path).expect(200);
      expect(body.name).toBe("Elara");
      expect(body.state.notes).toBe("");
    }
    expect((await as(lea).get(path)).body.state.notes).toBe("My secret");
    expect((await as(stranger).get(path)).body.code).toBe("CAMPAIGN_NOT_FOUND");
    // Reading through the game gives no right on the character itself.
    expect((await as(gm).get(`/characters/${elara}`)).status).toBe(404);
  });

  it("tells the lobbies of the game that a player chose a character", async () => {
    const elara = await newCharacter(lea, "Elara");
    const socket = io(`${test.url}${LOBBY_NAMESPACE}`, {
      transports: ["websocket"],
      forceNew: true,
      extraHeaders: { cookie: gm.cookie },
    });
    sockets.push(socket);
    await socket.timeout(2000).emitWithAck(LOBBY_EVENTS.watch, { campaignId: game.id });
    const changed = nextMessage(socket, LOBBY_EVENTS.changed);
    await choose(lea, elara);
    expect(await changed).toEqual({ campaignId: game.id });
  });

  describe("at the table", () => {
    async function openTable(user = gm, audience: "gm" | "players" = "gm"): Promise<Socket> {
      const socket = io(test.url, {
        transports: ["websocket"],
        forceNew: true,
        extraHeaders: { cookie: user.cookie },
      });
      sockets.push(socket);
      const ack: unknown = await socket
        .timeout(2000)
        .emitWithAck(TABLE_EVENTS.join, { campaignId: game.id, audience });
      expect(ack).toEqual({ ok: true });
      return socket;
    }

    const place = (socket: Socket, characterId: string) =>
      emitWithAck(socket, TABLE_EVENTS.addCharacter, {
        campaignId: game.id,
        characterId,
        position: { column: 1, row: 1 },
      });

    it("places the game's characters only, each token given to its player", async () => {
      const elara = await newCharacter(lea, "Elara");
      const outsider = await newCharacter(stranger, "Outsider");
      const socket = await openTable();
      for (const id of [elara, outsider])
        expect(await place(socket, id)).toMatchObject({
          ok: false,
          error: { code: "CHARACTER_NOT_FOUND" },
        });
      await choose(lea, elara);
      const update = nextMessage<TableState>(socket, TABLE_EVENTS.gmState);
      expect(await place(socket, elara)).toMatchObject({ ok: true });
      expect((await update).tokens).toMatchObject([
        { name: "Elara", characterId: elara, ownerId: lea.id, speed: 30 },
      ]);
    });

    it("refuses a player the same way, whether the character is in the game or not", async () => {
      const elara = await newCharacter(lea, "Elara");
      const outsider = await newCharacter(stranger, "Outsider");
      await choose(lea, elara);
      const socket = await openTable(tom, "players");
      for (const id of [elara, outsider])
        expect(await place(socket, id)).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    });

    it("gives the token back to nobody when its player takes the character out", async () => {
      const elara = await newCharacter(lea, "Elara");
      await choose(lea, elara);
      const socket = await openTable();
      expect(await place(socket, elara)).toMatchObject({ ok: true });
      const update = nextMessage<TableState>(socket, TABLE_EVENTS.gmState);
      await choose(lea, null);
      expect((await update).tokens).toMatchObject([
        { name: "Elara", characterId: elara, ownerId: null },
      ]);
    });

    it("writes damage on the sheet while the character is in the game, not after", async () => {
      const elara = await newCharacter(lea, "Elara");
      await choose(lea, elara);
      const socket = await openTable();
      const [tokenId] = ((await place(socket, elara)) as { tokenIds: string[] }).tokenIds;
      const hitPoints = async () =>
        (await as(lea).get(`/characters/${elara}`)).body.state.currentHitPoints as number;
      const full = await hitPoints();
      const setTo = (current: number) =>
        emitWithAck(socket, TABLE_EVENTS.setHitPoints, { campaignId: game.id, tokenId, current });
      await setTo(full - 2);
      await expect.poll(hitPoints).toBe(full - 2);
      await choose(lea, null);
      await setTo(1);
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(await hitPoints()).toBe(full - 2);
    });

    it("never writes on the sheet of a character put in a token by hand", async () => {
      const outsider = await newCharacter(stranger, "Outsider");
      const socket = await openTable();
      const added = await emitWithAck(socket, TABLE_EVENTS.addTokens, {
        campaignId: game.id,
        tokens: [
          {
            name: "Fake",
            kind: "character",
            position: { column: 2, row: 1 },
            isVisibleToPlayers: true,
            hitPoints: { current: 5, maximum: 5 },
            characterId: outsider,
          },
        ],
      });
      const [tokenId] = (added as { tokenIds: string[] }).tokenIds;
      const state = async () =>
        (await as(stranger).get(`/characters/${outsider}`)).body.state as unknown;
      const before = await state();
      await emitWithAck(socket, TABLE_EVENTS.setHitPoints, {
        campaignId: game.id,
        tokenId,
        current: 1,
      });
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(await state()).toEqual(before);
    });
  });
});
