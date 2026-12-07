// @vitest-environment node
import { describe, expect, it } from "vitest";
import { MAX_BARS, computeOdds, formatChance, monotonePath, oddsShape } from "./odds";

describe("computeOdds", () => {
  it("calcule les probabilités exactes d'un jet de la palette", () => {
    const odds = computeOdds("2d6 + 1")!;
    expect(odds.min).toBe(3);
    expect(odds.max).toBe(13);
    expect(odds.exact).toBe(true);
    expect(odds.distribution.find((entry) => entry.value === 8)?.probability).toBeCloseTo(6 / 36);
  });

  it("ne calcule rien pour une expression vide ou invalide", () => {
    expect(computeOdds("")).toBeNull();
    expect(computeOdds("2d7")).toBeNull();
  });
});

describe("oddsShape", () => {
  it(`trace des barres jusqu'à ${MAX_BARS} totaux, une courbe au-delà`, () => {
    expect(oddsShape(computeOdds("1d20 + 5")!)).toBe("bars");
    expect(oddsShape(computeOdds("7d6")!)).toBe("bars");
    expect(oddsShape(computeOdds("10d6")!)).toBe("curve");
  });
});

describe("monotonePath", () => {
  /** Coordonnées des points de contrôle d'un chemin `M…C…`. */
  const numbers = (path: string) => path.replace(/[MC]/g, " ").trim().split(/[ ,]+/).map(Number);

  it("passe par chaque point", () => {
    const path = monotonePath([
      { x: 0, y: 10 },
      { x: 10, y: 0 },
      { x: 20, y: 10 },
    ]);
    expect(path.startsWith("M0,10C")).toBe(true);
    expect(path).toContain(",10,0C");
    expect(path.endsWith(",20,10")).toBe(true);
  });

  it("ne dépasse jamais les points qu'elle relie : pas de bosse, pas de valeur négative", () => {
    const points = [0, 0, 1, 8, 9, 9, 8, 1, 0, 0].map((y, x) => ({ x: x * 10, y }));
    const values = numbers(monotonePath(points));
    const ys = values.filter((_, i) => i % 2 === 1);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(9);
  });

  it("gère zéro ou un point", () => {
    expect(monotonePath([])).toBe("");
    expect(monotonePath([{ x: 1, y: 2 }])).toBe("M1,2");
  });
});

describe("formatChance", () => {
  it.each([
    [0, "0 %"],
    [1, "100 %"],
    [0.5833, "58,3 %"],
    [0.00042, "0,042 %"],
    [0.000001, "< 0,001 %"],
    [0.99995, "> 99,9 %"],
  ])("écrit %f comme « %s »", (probability, text) => {
    expect(formatChance(probability).replace(/\u202f|\u00a0/g, " ")).toBe(text);
  });
});
