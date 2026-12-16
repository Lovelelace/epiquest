import { ConflictException, UnauthorizedException } from "@nestjs/common";

/** Same response whether or not the address exists: it does not reveal who has an account. */
export const invalidCredentials = () =>
  new UnauthorizedException({
    code: "INVALID_CREDENTIALS",
    message: "Incorrect email address or password.",
  });

export const unauthenticated = () =>
  new UnauthorizedException({ code: "UNAUTHENTICATED", message: "You are not signed in." });

export const emailTaken = () =>
  new ConflictException({
    code: "EMAIL_TAKEN",
    message: "An account already exists with this email address.",
  });
