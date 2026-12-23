import { healthResponseSchema } from "@epiquest/schemas";
import { ApiError, apiRequest, errorMessage, NetworkError } from ".";
import { resolveApiUrl } from "./api-url";

const respond = (body: unknown, status = 200) =>
  jest.spyOn(globalThis, "fetch").mockResolvedValue(Response.json(body, { status }));

afterEach(() => jest.restoreAllMocks());

describe("API address", () => {
  it("prefers the configured address, without its trailing slash", () => {
    expect(resolveApiUrl("https://api.example.com/", "192.168.1.20:8081")).toBe(
      "https://api.example.com",
    );
  });

  it("follows the computer that serves the app in development", () => {
    expect(resolveApiUrl(undefined, "192.168.1.20:8081")).toBe("http://192.168.1.20:3000");
    expect(resolveApiUrl(undefined, undefined)).toBe("http://localhost:3000");
  });
});

describe("API calls", () => {
  it("returns the validated response", async () => {
    respond({ status: "ok" });
    await expect(apiRequest(healthResponseSchema, "/health")).resolves.toEqual({ status: "ok" });
  });

  it("keeps the server's code and message on an error", async () => {
    respond({ code: "EMAIL_TAKEN", message: "Already used." }, 409);
    const error = await apiRequest(healthResponseSchema, "/health").catch((reason) => reason);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: "EMAIL_TAKEN", message: "Already used." });
  });

  it("tells an unreachable server apart from a refusal", async () => {
    jest.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Network request failed"));
    const error = await apiRequest(healthResponseSchema, "/health").catch((reason) => reason);
    expect(error).toBeInstanceOf(NetworkError);
    expect(errorMessage(error)).toMatch(/Could not reach the server/);
  });
});
