import { createSequenceRandom, type RollDie } from "@epiquest/rules";
import { diceRollSchema } from "@epiquest/schemas";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { RandomModule, ROLL_DIE } from "../../shared/random/random.module.js";
import { DiceModule } from "./dice.module.js";

let app: INestApplication | undefined;

/** Application de test avec un tirage choisi (valeurs scriptées ou fonction). */
async function startApp(rollDie: RollDie): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [DiceModule, RandomModule] })
    .overrideProvider(ROLL_DIE)
    .useValue(rollDie)
    .compile();
  app = moduleRef.createNestApplication();
  await app.init();
  return app;
}

const rollWith = async (values: number[], body: object) =>
  request((await startApp(createSequenceRandom(values))).getHttpServer())
    .post("/dice/rolls")
    .send(body);

afterEach(async () => {
  await app?.close();
  app = undefined;
});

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
    const server = (
      await startApp((sides) => {
        asked.push(sides);
        return 1;
      })
    ).getHttpServer();
    await request(server).post("/dice/rolls").send({ expression: "1d20 + 2d6" }).expect(201);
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
      const response = await rollWith([], body as object);
      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ code: "INVALID_INPUT" });
    },
  );
});
