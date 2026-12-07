import { PGlite } from "@electric-sql/pglite";
import { migrationsFolder, schema } from "@epiquest/db";
import { createSequenceRandom, type RollDie } from "@epiquest/rules";
import { diceRollSchema } from "@epiquest/schemas";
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
    expect(history).toEqual([rolled]);
    expect(rolled.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(Number.isNaN(Date.parse(rolled.rolledAt))).toBe(false);
  });

  it("renvoie les jets du plus récent au plus ancien", async () => {
    for (const value of [1, 2, 3]) {
      await rollWith([value], { expression: "1d6" }).expect(201);
    }
    const history = (await http().get("/dice/rolls").expect(200)).body as { total: number }[];
    expect(history.map((roll) => roll.total)).toEqual([3, 2, 1]);
  });

  it("limite le nombre de jets renvoyés", async () => {
    for (const value of [1, 2, 3]) {
      await rollWith([value], { expression: "1d6" }).expect(201);
    }
    const history = (await http().get("/dice/rolls?limit=2").expect(200)).body as {
      total: number;
    }[];
    expect(history.map((roll) => roll.total)).toEqual([3, 2]);
  });

  it("n'enregistre pas les jets refusés", async () => {
    await rollWith([], { expression: "2d7" }).expect(400);
    await rollWith([4], { expression: "1d6/0" }).expect(400);
    expect((await http().get("/dice/rolls").expect(200)).body).toEqual([]);
  });

  it("garde le détail complet des dés", async () => {
    await rollWith([1, 15, 9], { expression: "2d20ro1kh1" }).expect(201);
    const [roll] = (await http().get("/dice/rolls").expect(200)).body;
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
