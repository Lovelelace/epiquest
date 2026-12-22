import { z } from "zod";

/** Password lengths (ADR 0005): no composition rule, only length. */
export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 128;
export const MAX_DISPLAY_NAME_LENGTH = 40;
export const MAX_EMAIL_LENGTH = 254;

/** Email address, trimmed and lowercased: it is the sign-in identifier. */
export const emailSchema = z.string().trim().toLowerCase().max(MAX_EMAIL_LENGTH).pipe(z.email());

/** Password as entered: never modified (no `trim`), never returned or logged. */
export const passwordSchema = z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH);

/** Sign-up: `POST /auth/register`. */
export const registerRequestSchema = z.object({
  email: emailSchema,
  /** Display name at the table, to escape when displayed (SEC-15). */
  displayName: z.string().trim().min(1).max(MAX_DISPLAY_NAME_LENGTH),
  password: passwordSchema,
});

export type RegisterRequest = z.infer<typeof registerRequestSchema>;

/**
 * Sign-in: `POST /auth/login`. The password is only checked for maximum length: a password that
 * is too short gets the same response as a wrong password.
 */
export const loginRequestSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
});

export type LoginRequest = z.infer<typeof loginRequestSchema>;

/** Signed-in account, as returned by the API: never a password hash. */
export const accountSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  displayName: z.string(),
});

export type Account = z.infer<typeof accountSchema>;

/**
 * Session opened from the mobile app (`POST /auth/app/login`, `POST /auth/app/register`). The web
 * app never receives its token: it stays in an `HttpOnly` cookie.
 */
export const appSessionSchema = z.object({
  token: z.string().min(1),
  account: accountSchema,
});

export type AppSession = z.infer<typeof appSessionSchema>;
