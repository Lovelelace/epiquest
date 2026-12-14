import { PGlite } from "@electric-sql/pglite";
import { migrationsFolder, schema } from "@epiquest/db";
import { createSequenceRandom, rollDice, type RollDie } from "@epiquest/rules";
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
/** Die roller used by the server; each test picks its own. */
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

/** Makes a roll with scripted dice: `rollWith([3, 5], { expression: "2d6" })`. */
const rollWith = (values: number[], body: unknown) => {
  currentRollDie = createSequenceRandom(values);
  return http()
    .post("/dice/rolls")
    .send(body as object);
};

/** Message of the dice engine's error for `expression`: the server returns it unchanged. */
function engineErrorMessage(expression: string): string {
  try {
    rollDice(expression, () => 1);
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error(`"${expression}" should be rejected by the dice engine`);
}

describe("POST /dice/rolls", () => {
  it("rolls with the server's die roller and returns the breakdown", async () => {
    const response = await rollWith([3, 5], { expression: "2D6+3", label: "Damage" });
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      expression: "2d6 + 3",
      label: "Damage",
      total: 11,
      detail: "2d6 [3, 5] + 3 = 11",
      groups: [{ count: 2, sides: 6, rolls: [3, 5], kept: [true, true], subtotal: 8 }],
    });
    expect(diceRollSchema.safeParse(response.body).success).toBe(true);
  });

  it("sets a missing label to null", async () => {
    const response = await rollWith([12], { expression: "1d20" });
    expect(response.body).toMatchObject({ label: null, total: 12 });
  });

  it("handles the engine's modifiers", async () => {
    const response = await rollWith([1, 15, 9], { expression: "2d20ro1kh1 + 5" });
    expect(response.body).toMatchObject({ total: 20, detail: "2d20ro1kh1 [1→15, (9)] + 5 = 20" });
  });

  it("uses the injected die roller for every die", async () => {
    const asked: number[] = [];
    currentRollDie = (sides) => {
      asked.push(sides);
      return 1;
    };
    await http().post("/dice/rolls").send({ expression: "1d20 + 2d6" }).expect(201);
    expect(asked).toEqual([20, 6, 6]);
  });

  it("returns the engine's error with its code and position", async () => {
    const response = await rollWith([], { expression: "2d7" });
    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      code: "INVALID_DIE_SIZE",
      message: engineErrorMessage("2d7"),
      details: {
        sides: 7,
        allowed: "d4, d6, d8, d10, d12, d20, d100",
        position: 3,
        span: { start: 2, end: 3 },
      },
    });
  });

  it("returns the division-by-zero error", async () => {
    const response = await rollWith([4], { expression: "1d6/0" });
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: "DIVISION_BY_ZERO",
      details: { span: { start: 4, end: 5 } },
    });
  });

  it.each([{}, { expression: "" }, { expression: "1d20", label: "x".repeat(101) }, "1d20"])(
    "rejects an invalid request (%j)",
    async (body) => {
      const response = await rollWith([], body);
      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ code: "INVALID_INPUT" });
    },
  );
});

describe("roll history", () => {
  it("stores each roll with an id and its date", async () => {
    const rolled = (await rollWith([4, 6], { expression: "2d6", label: "Healing" })).body;
    const history = (await http().get("/dice/rolls").expect(200)).body;
    expect(history).toEqual({ rolls: [rolled], nextCursor: null });
    expect(rolled.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(Number.isNaN(Date.parse(rolled.rolledAt))).toBe(false);
  });

  it("returns rolls from newest to oldest", async () => {
    for (const value of [1, 2, 3]) {
      await rollWith([value], { expression: "1d6" }).expect(201);
    }
    const history = (await http().get("/dice/rolls").expect(200)).body as DiceRollsPage;
    expect(history.rolls.map((roll) => roll.total)).toEqual([3, 2, 1]);
  });

  it("limits the number of rolls returned", async () => {
    for (const value of [1, 2, 3]) {
      await rollWith([value], { expression: "1d6" }).expect(201);
    }
    const history = (await http().get("/dice/rolls?limit=2").expect(200)).body as DiceRollsPage;
    expect(history.rolls.map((roll) => roll.total)).toEqual([3, 2]);
    expect(history.nextCursor).toBe(history.rolls[1]!.id);
  });

  it("does not store rejected rolls", async () => {
    await rollWith([], { expression: "2d7" }).expect(400);
    await rollWith([4], { expression: "1d6/0" }).expect(400);
    expect((await http().get("/dice/rolls").expect(200)).body).toEqual({
      rolls: [],
      nextCursor: null,
    });
  });

  it("keeps the full dice breakdown", async () => {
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

  it.each(["0", "101", "abc"])("rejects limit=%s", async (limit) => {
    const response = await http().get(`/dice/rolls?limit=${limit}`);
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ code: "INVALID_INPUT" });
  });
});

describe("history pages", () => {
  /** Inserts rolls directly into the database, at the given date (microseconds included). */
  async function insert(rolls: { total: number; at: string }[]) {
    for (const { total, at } of rolls) {
      await client.query(
        "insert into dice_rolls (expression, total, groups, detail, rolled_at) values ($1, $2, $3, $4, $5)",
        ["1d20", total, JSON.stringify([]), `1d20 = ${total}`, at],
      );
    }
  }

  /** Walks through every page and returns the totals, page by page. */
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

  it("chains pages with no gap and no duplicate", async () => {
    await insert(
      [1, 2, 3, 4, 5, 6, 7].map((total) => ({ total, at: `2026-12-07T10:00:0${total}.000Z` })),
    );
    expect(await walk(3)).toEqual([[7, 6, 5], [4, 3, 2], [1]]);
  });

  it("skips no roll made at the same date, or in the same millisecond", async () => {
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

  it("returns a last page without a cursor when the count is exact", async () => {
    await insert([1, 2].map((total) => ({ total, at: `2026-12-07T10:00:0${total}.000Z` })));
    expect(await walk(2)).toEqual([[2, 1]]);
  });

  it("rejects a cursor that is not a roll id", async () => {
    const response = await http().get("/dice/rolls?before=abc");
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: "INVALID_INPUT",
      details: { before: expect.any(Array) },
    });
  });

  it("rejects a cursor that matches no roll", async () => {
    const unknown = "0f8e2a1c-5b3d-4c6e-9f7a-1b2c3d4e5f60";
    const response = await http().get(`/dice/rolls?before=${unknown}`);
    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      code: "UNKNOWN_CURSOR",
      message: "This cursor matches no roll: start again from the first page.",
      details: { before: unknown },
    });
  });
});
