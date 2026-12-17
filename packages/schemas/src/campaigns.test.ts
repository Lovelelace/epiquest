import { describe, expect, it } from "vitest";
import {
  createCampaignRequestSchema,
  formatInviteCode,
  normalizeInviteCode,
  updateCampaignRequestSchema,
} from "./campaigns.js";

describe("normalizeInviteCode", () => {
  it("accepts a code typed in lowercase, with a dash or spaces", () => {
    expect(normalizeInviteCode("K7QM2XTA")).toBe("K7QM2XTA");
    expect(normalizeInviteCode("k7qm-2xta")).toBe("K7QM2XTA");
    expect(normalizeInviteCode(" K7QM 2XTA ")).toBe("K7QM2XTA");
  });

  it("refuses what cannot be a code", () => {
    expect(normalizeInviteCode("")).toBeNull();
    expect(normalizeInviteCode("K7QM2XT")).toBeNull();
    expect(normalizeInviteCode("K7QM2XTAB")).toBeNull();
    // I, L, O, 0 and 1 are not in the alphabet.
    expect(normalizeInviteCode("K7QM2XT0")).toBeNull();
    expect(normalizeInviteCode("K7QM/XTA")).toBeNull();
  });
});

describe("formatInviteCode", () => {
  it("splits the code in two halves", () => {
    expect(formatInviteCode("K7QM2XTA")).toBe("K7QM-2XTA");
  });

  it("gives back a form that normalizes to the same code", () => {
    expect(normalizeInviteCode(formatInviteCode("K7QM2XTA"))).toBe("K7QM2XTA");
  });
});

describe("game settings", () => {
  it("fills in the defaults at creation", () => {
    expect(createCampaignRequestSchema.parse({ name: "La Mine" })).toEqual({
      name: "La Mine",
      description: "",
      maxPlayers: 5,
      playersMoveTokens: false,
    });
  });

  it("needs at least one setting to change", () => {
    expect(updateCampaignRequestSchema.safeParse({}).success).toBe(false);
    expect(updateCampaignRequestSchema.safeParse({ maxPlayers: 3 }).success).toBe(true);
  });
});
