import { describe, expect, it } from "vitest";
import { sessionTokenFrom, sessionTokenFromHandshake } from "./request-token.js";

describe("sessionTokenFrom", () => {
  it("reads the mobile app's bearer token or the web app's cookie", () => {
    expect(sessionTokenFrom({ authorization: "Bearer abc" })).toBe("abc");
    expect(sessionTokenFrom({ cookie: "epiquest_session=xyz" })).toBe("xyz");
    expect(sessionTokenFrom({})).toBeUndefined();
  });

  it("never falls back to the cookie when the Authorization header is wrong", () => {
    for (const authorization of ["Basic abc", "Bearer", "Bearer a b", ""]) {
      expect(sessionTokenFrom({ authorization, cookie: "epiquest_session=xyz" })).toBeUndefined();
    }
  });
});

describe("sessionTokenFromHandshake", () => {
  it("reads the mobile app's token, or the web app's cookie", () => {
    const headers = { cookie: "epiquest_session=xyz" };
    expect(sessionTokenFromHandshake({ headers: {}, auth: { token: "abc" } })).toBe("abc");
    expect(sessionTokenFromHandshake({ headers, auth: {} })).toBe("xyz");
    expect(sessionTokenFromHandshake({ headers })).toBe("xyz");
    expect(sessionTokenFromHandshake({ headers, auth: { token: 12 } })).toBeUndefined();
  });
});
