import { PGlite } from "@electric-sql/pglite";
import { migrationsFolder, schema } from "@epiquest/db";
import { createSequenceRandom, type RollDie } from "@epiquest/rules";
import { diceRollSchema, diceRollsPageSchema, type DiceRollsPage } from "@epiquest/schemas";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { RandomModule, ROLL_DIE } from "../../shared/random/random.module.js";
import { DICE_DATABASE } from "./dice-database.js";
import { DiceModule } from "./dice.module.js";

let app: INestApplication;
let client: PGlite;
/** Tirage utilisé par le serveur ; chaque test choisit le sien. */
let currentRollDie: RollDie = () => 1;

beforeAll(async () => {
  client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder });
  const moduleRef = await Test.createTestingModule({ imports: [DiceModule, RandomModule] })
    .overrideProvider(ROLL_DIE)
    .useValue((sides: number) => currentRollDie(sides))
    .overrideProvider(DICE_DATABASE)
    .useValue(db)
    .compile();
  app = moduleRef.createNestApplication();
  await app.init();
}, 60_000);

afterAll(async () => {
  await app.close();
  await client.close();
});

beforeEach(async () => {
  await client.exec("delete from dice_rolls");
  currentRollDie = () => 1;
});

const http = () => request(app.getHttpServer());

/** Lance un jet avec des dés scriptés : `rollWith([3, 5], { expression: "2d6" })`. */
const rollWith = (values: number[], body: unknown) => {
  currentRollDie = createSequenceRandom(values);
  return http()
    .post("/dice/rolls")
    .send(body as object);
};

describe("POST /dice/rolls", () => {
  it("lance le jet avec le tirage du serveur et renvoie son détail", async () => {
    const response = await rollWith([3, 5], { expression: "2D6+3", label: "Dégâts" });
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      expression: "2d6 + 3",
      label: "Dégâts",
      total: 11,
      detail: "2d6 [3, 5] + 3 = 11",
      groups: [{ count: 2, sides: 6, rolls: [3, 5], kept: [true, true], subtotal: 8 }],
    });
    expect(diceRollSchema.safeParse(response.body).success).toBe(true);
  });

  it("met un libellé absent à null", async () => {
    const response = await rollWith([12], { expression: "1d20" });
    expect(response.body).toMatchObject({ label: null, total: 12 });
  });

  it("gère les modificateurs du moteur", async () => {
    const response = await rollWith([1, 15, 9], { expression: "2d20ro1kh1 + 5" });
    expect(response.body).toMatchObject({ total: 20, detail: "2d20ro1kh1 [1→15, (9)] + 5 = 20" });
  });

  it("utilise le tirage injecté pour chaque dé", async () => {
    const asked: number[] = [];
    currentRollDie = (sides) => {
      asked.push(sides);
      return 1;
    };
    await http().post("/dice/rolls").send({ expression: "1d20 + 2d6" }).expect(201);
    expect(asked).toEqual([20, 6, 6]);
  });

  it("renvoie l'erreur du moteur avec son code et sa position", async () => {
    const response = await rollWith([], { expression: "2d7" });
    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      code: "INVALID_DIE_SIZE",
      message:
        "Le dé à 7 faces n'existe pas (position 3). Dés autorisés : d4, d6, d8, d10, d12, d20, d100.",
      details: {
        sides: 7,
        allowed: "d4, d6, d8, d10, d12, d20, d100",
        position: 3,
        span: { start: 2, end: 3 },
      },
    });
  });

  it("renvoie l'erreur d'une division par zéro", async () => {
    const response = await rollWith([4], { expression: "1d6/0" });
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: "DIVISION_BY_ZERO",
      details: { span: { start: 4, end: 5 } },
    });
  });

  it.each([{}, { expression: "" }, { expression: "1d20", label: "x".repeat(101) }, "1d20"])(
    "refuse une demande invalide (%j)",
    async (body) => {
      const response = await rollWith([], body);
      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ code: "INVALID_INPUT" });
    },
  );
});

describe("historique des jets", () => {
  it("enregistre chaque jet avec un identifiant et sa date", async () => {
    const rolled = (await rollWith([4, 6], { expression: "2d6", label: "Soins" })).body;
    const history = (await http().get("/dice/rolls").expect(200)).body;
    expect(history).toEqual({ rolls: [rolled], nextCursor: null });
    expect(rolled.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(Number.isNaN(Date.parse(rolled.rolledAt))).toBe(false);
  });

  it("renvoie les jets du plus récent au plus ancien", async () => {
    for (const value of [1, 2, 3]) {
      await rollWith([value], { expression: "1d6" }).expect(201);
    }
    const history = (await http().get("/dice/rolls").expect(200)).body as DiceRollsPage;
    expect(history.rolls.map((roll) => roll.total)).toEqual([3, 2, 1]);
  });

  it("limite le nombre de jets renvoyés", async () => {
    for (const value of [1, 2, 3]) {
      await rollWith([value], { expression: "1d6" }).expect(201);
    }
    const history = (await http().get("/dice/rolls?limit=2").expect(200)).body as DiceRollsPage;
    expect(history.rolls.map((roll) => roll.total)).toEqual([3, 2]);
    expect(history.nextCursor).toBe(history.rolls[1]!.id);
  });

  it("n'enregistre pas les jets refusés", async () => {
    await rollWith([], { expression: "2d7" }).expect(400);
    await rollWith([4], { expression: "1d6/0" }).expect(400);
    expect((await http().get("/dice/rolls").expect(200)).body).toEqual({
      rolls: [],
      nextCursor: null,
    });
  });

  it("garde le détail complet des dés", async () => {
    await rollWith([1, 15, 9], { expression: "2d20ro1kh1" }).expect(201);
    const [roll] = (await http().get("/dice/rolls").expect(200)).body.rolls;
    expect(roll.groups).toEqual([
      {
        count: 2,
        sides: 20,
        rolls: [15, 9],
        rerolledFrom: [1, null],
        kept: [true, false],
        subtotal: 15,
        span: { start: 0, end: 10 },
      },
    ]);
  });

  it.each(["0", "101", "abc"])("refuse limit=%s", async (limit) => {
    const response = await http().get(`/dice/rolls?limit=${limit}`);
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ code: "INVALID_INPUT" });
  });
});

describe("pages de l'historique", () => {
  /** Enregistre des jets directement en base, à la date voulue (µs comprises). */
  async function insert(rolls: { total: number; at: string }[]) {
    for (const { total, at } of rolls) {
      await client.query(
        "insert into dice_rolls (expression, total, groups, detail, rolled_at) values ($1, $2, $3, $4, $5)",
        ["1d20", total, JSON.stringify([]), `1d20 = ${total}`, at],
      );
    }
  }

  /** Parcourt toutes les pages et renvoie les totaux, page par page. */
  async function walk(limit: number): Promise<number[][]> {
    const pages: number[][] = [];
    let cursor: string | null = null;
    do {
      const query: string =
        cursor === null ? `?limit=${limit}` : `?limit=${limit}&before=${cursor}`;
      const body = (await http().get(`/dice/rolls${query}`).expect(200)).body as DiceRollsPage;
      expect(diceRollsPageSchema.safeParse(body).success).toBe(true);
      pages.push(body.rolls.map((roll) => roll.total));
      cursor = body.nextCursor;
    } while (cursor !== null && pages.length < 20);
    return pages;
  }

  it("enchaîne les pages sans trou ni doublon", async () => {
    await insert(
      [1, 2, 3, 4, 5, 6, 7].map((total) => ({ total, at: `2026-12-07T10:00:0${total}.000Z` })),
    );
    expect(await walk(3)).toEqual([[7, 6, 5], [4, 3, 2], [1]]);
  });

  it("ne saute aucun jet tombé à la même date, ni à la même milliseconde", async () => {
    await insert([
      { total: 1, at: "2026-12-07T10:00:00.123000Z" },
      { total: 2, at: "2026-12-07T10:00:00.123000Z" },
      { total: 3, at: "2026-12-07T10:00:00.123000Z" },
      { total: 4, at: "2026-12-07T10:00:00.123200Z" },
      { total: 5, at: "2026-12-07T10:00:00.123456Z" },
    ]);
    const pages = await walk(2);
    const totals = pages.flat();
    expect(totals).toHaveLength(5);
    expect(new Set(totals).size).toBe(5);
    expect(totals.slice(0, 2)).toEqual([5, 4]);
  });

  it("donne une dernière page sans curseur quand le compte tombe juste", async () => {
    await insert([1, 2].map((total) => ({ total, at: `2026-12-07T10:00:0${total}.000Z` })));
    expect(await walk(2)).toEqual([[2, 1]]);
  });

  it("refuse un curseur qui n'est pas un identifiant de jet", async () => {
    const response = await http().get("/dice/rolls?before=abc");
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: "INVALID_INPUT",
      details: { before: expect.any(Array) },
    });
  });

  it("refuse un curseur qui ne correspond à aucun jet", async () => {
    const unknown = "0f8e2a1c-5b3d-4c6e-9f7a-1b2c3d4e5f60";
    const response = await http().get(`/dice/rolls?before=${unknown}`);
    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      code: "UNKNOWN_CURSOR",
      message: "Ce curseur ne correspond à aucun jet : repartez de la première page.",
      details: { before: unknown },
    });
  });
});
