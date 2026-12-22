import { describe, expect, it } from "vitest";
import { sessionTokenFrom } from "./request-token.js";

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
