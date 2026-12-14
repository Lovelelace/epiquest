import { describe, expect, it } from "vitest";
import { readCookie, sessionCookieOptions } from "./session-cookie.js";

describe("readCookie", () => {
  it("trouve le cookie parmi les autres", () => {
    expect(readCookie("theme=sombre; epiquest_session=abc-123; x=1", "epiquest_session")).toBe(
      "abc-123",
    );
  });

  it("ne confond pas un nom qui en contient un autre", () => {
    expect(readCookie("old_epiquest_session=abc", "epiquest_session")).toBeUndefined();
  });

  it("renvoie undefined sans en-tête, sans cookie ou pour une valeur mal encodée", () => {
    expect(readCookie(undefined, "s")).toBeUndefined();
    expect(readCookie("a=1", "s")).toBeUndefined();
    expect(readCookie("s=%E0%A4%A", "s")).toBeUndefined();
  });
});

describe("sessionCookieOptions", () => {
  it("rend le cookie illisible par la page et limité au même site (SEC-05)", () => {
    expect(sessionCookieOptions(true)).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
    });
  });
});
