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
  it("lowercases the email address and trims surrounding spaces", () => {
    const parsed = registerRequestSchema.parse({ ...valid, email: "  Lea@Example.COM " });
    expect(parsed.email).toBe("lea@example.com");
  });

  it("keeps the password as is, spaces included", () => {
    const password = "  surrounding spaces  ";
    expect(registerRequestSchema.parse({ ...valid, password }).password).toBe(password);
  });

  it("rejects a password that is too short or too long", () => {
    const tooShort = "a".repeat(MIN_PASSWORD_LENGTH - 1);
    const tooLong = "a".repeat(MAX_PASSWORD_LENGTH + 1);
    expect(registerRequestSchema.safeParse({ ...valid, password: tooShort }).success).toBe(false);
    expect(registerRequestSchema.safeParse({ ...valid, password: tooLong }).success).toBe(false);
  });

  it("rejects an invalid address and an empty name", () => {
    expect(registerRequestSchema.safeParse({ ...valid, email: "lea" }).success).toBe(false);
    expect(registerRequestSchema.safeParse({ ...valid, displayName: "   " }).success).toBe(false);
  });
});

describe("loginRequestSchema", () => {
  it("accepts a short password: it will simply be rejected as wrong", () => {
    expect(loginRequestSchema.safeParse({ email: valid.email, password: "short" }).success).toBe(
      true,
    );
  });
});

describe("accountSchema", () => {
  it("strips any extra field, such as a password hash", () => {
    const account = accountSchema.parse({
      id: "6f1c4c55-0a3c-4b8e-9a4c-2d1f7e1b9c10",
      email: valid.email,
      displayName: valid.displayName,
      passwordHash: "$argon2id$...",
    });
    expect(account).not.toHaveProperty("passwordHash");
  });
});
