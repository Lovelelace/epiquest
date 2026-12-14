import { describe, expect, it } from "vitest";
import {
  accountSchema,
  loginRequestSchema,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  registerRequestSchema,
} from "./auth.js";

const valid = { email: "lea@example.com", displayName: "Léa", password: "correct horse battery" };

describe("registerRequestSchema", () => {
  it("met l'adresse e-mail en minuscules et retire les espaces autour", () => {
    const parsed = registerRequestSchema.parse({ ...valid, email: "  Lea@Example.COM " });
    expect(parsed.email).toBe("lea@example.com");
  });

  it("garde le mot de passe tel quel, espaces compris", () => {
    const password = "  espaces autour  ";
    expect(registerRequestSchema.parse({ ...valid, password }).password).toBe(password);
  });

  it("refuse un mot de passe trop court ou trop long", () => {
    const tooShort = "a".repeat(MIN_PASSWORD_LENGTH - 1);
    const tooLong = "a".repeat(MAX_PASSWORD_LENGTH + 1);
    expect(registerRequestSchema.safeParse({ ...valid, password: tooShort }).success).toBe(false);
    expect(registerRequestSchema.safeParse({ ...valid, password: tooLong }).success).toBe(false);
  });

  it("refuse une adresse invalide et un nom vide", () => {
    expect(registerRequestSchema.safeParse({ ...valid, email: "lea" }).success).toBe(false);
    expect(registerRequestSchema.safeParse({ ...valid, displayName: "   " }).success).toBe(false);
  });
});

describe("loginRequestSchema", () => {
  it("accepte un mot de passe court : il sera simplement refusé comme faux", () => {
    expect(loginRequestSchema.safeParse({ email: valid.email, password: "court" }).success).toBe(
      true,
    );
  });
});

describe("accountSchema", () => {
  it("retire tout champ en trop, comme une empreinte de mot de passe", () => {
    const account = accountSchema.parse({
      id: "6f1c4c55-0a3c-4b8e-9a4c-2d1f7e1b9c10",
      email: valid.email,
      displayName: valid.displayName,
      passwordHash: "$argon2id$...",
    });
    expect(account).not.toHaveProperty("passwordHash");
  });
});
