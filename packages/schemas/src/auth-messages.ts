import type { z } from "zod";

export type FieldErrors<Field extends string> = Partial<Record<Field, string>>;

/** Messages for the account form fields, on the web and in the mobile app, by field and error type. */
const MESSAGES: Record<string, Partial<Record<string, string>>> = {
  email: {
    default: "Enter a valid email address, for example name@example.com.",
    too_big: "The email address is too long.",
  },
  displayName: {
    too_small: "Enter the display name shown at the table.",
    too_big: "The display name is at most 40 characters long.",
  },
  password: {
    too_small: "The password must be at least 10 characters long.",
    too_big: "The password is at most 128 characters long.",
  },
};

/** First error of each field, as a readable message. `overrides` replaces messages for one form. */
export function accountFieldErrors<Field extends string>(
  error: z.ZodError,
  overrides: Record<string, Partial<Record<string, string>>> = {},
): FieldErrors<Field> {
  const errors: FieldErrors<Field> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0]) as Field;
    if (errors[field] !== undefined) continue;
    const messages = { ...MESSAGES[field], ...overrides[field] };
    errors[field] = messages[issue.code] ?? messages.default ?? "This field is invalid.";
  }
  return errors;
}
