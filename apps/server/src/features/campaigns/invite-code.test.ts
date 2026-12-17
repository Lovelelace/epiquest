import { describe, expect, it } from "vitest";
import { INVITE_CODE_ALPHABET as INVITE_ALPHABET, INVITE_CODE_LENGTH } from "@epiquest/schemas";
import { newInviteCode } from "./invite-code.js";

describe("newInviteCode", () => {
  it("draws 8 characters without easily confused ones", () => {
    const code = newInviteCode();
    expect(code).toMatch(new RegExp(`^[${INVITE_ALPHABET}]{${INVITE_CODE_LENGTH}}$`));
    expect(INVITE_ALPHABET).not.toMatch(/[ILO01]/);
  });

  it("uses the injected generator for each character", () => {
    expect(newInviteCode(() => 0)).toBe("AAAAAAAA");
    expect(newInviteCode((max) => max - 1)).toBe("99999999");
  });
});
