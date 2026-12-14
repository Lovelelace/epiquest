import { afterEach, describe, expect, it, vi } from "vitest";
import { postDiceRoll } from "./api";
import { ADVANTAGE_ROLL } from "./test-fixtures";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("postDiceRoll", () => {
  it("sends the request to the server and validates the response", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(ADVANTAGE_ROLL), { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(postDiceRoll({ expression: "2d20ro1kh1+5" })).resolves.toEqual(ADVANTAGE_ROLL);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/dice\/rolls$/);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ expression: "2d20ro1kh1+5" });
  });
});
