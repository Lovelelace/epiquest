import { describe, expect, it } from "vitest";
import { readCookie, sessionCookieOptions } from "./session-cookie.js";

describe("readCookie", () => {
  it("finds the cookie among the others", () => {
    expect(readCookie("theme=dark; epiquest_session=abc-123; x=1", "epiquest_session")).toBe(
      "abc-123",
    );
  });

  it("does not mistake a name that contains another one", () => {
    expect(readCookie("old_epiquest_session=abc", "epiquest_session")).toBeUndefined();
  });

  it("returns undefined with no header, no cookie or a badly encoded value", () => {
    expect(readCookie(undefined, "s")).toBeUndefined();
    expect(readCookie("a=1", "s")).toBeUndefined();
    expect(readCookie("s=%E0%A4%A", "s")).toBeUndefined();
  });
});

describe("sessionCookieOptions", () => {
  it("makes the cookie unreadable by the page and restricted to the same site (SEC-05)", () => {
    expect(sessionCookieOptions(true)).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
    });
  });
});
