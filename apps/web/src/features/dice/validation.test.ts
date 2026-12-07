import { describe, expect, it } from "vitest";
import { ApiError } from "@/shared/lib/http";
import { expressionErrorFromApi, validateExpression } from "./validation";

describe("validateExpression", () => {
  it.each(["", "   ", "1d20+5", "4d6kh3", "2d6ro2 + 1d4"])("accepte « %s »", (expression) => {
    expect(validateExpression(expression)).toBeNull();
  });

  it("donne le message et la position de l'erreur", () => {
    expect(validateExpression("2d7")).toEqual({
      message:
        "Le dé à 7 faces n'existe pas (position 3). Dés autorisés : d4, d6, d8, d10, d12, d20, d100.",
      span: { start: 2, end: 3 },
    });
  });
});

describe("expressionErrorFromApi", () => {
  it("reprend la position renvoyée par le serveur", () => {
    const error = new ApiError(400, "DIVISION_BY_ZERO", "Division par zéro.", {
      divisor: "0",
      span: { start: 4, end: 5 },
    });
    expect(expressionErrorFromApi(error)).toEqual({
      message: "Division par zéro.",
      span: { start: 4, end: 5 },
    });
  });

  it("se passe de position quand le serveur n'en donne pas", () => {
    expect(expressionErrorFromApi(new ApiError(400, "X", "Erreur."))).toEqual({
      message: "Erreur.",
    });
  });
});
