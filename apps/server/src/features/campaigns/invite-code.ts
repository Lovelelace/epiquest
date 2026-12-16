import { INVITE_CODE_ALPHABET, INVITE_CODE_LENGTH } from "@epiquest/schemas";
import { randomInt } from "node:crypto";

/**
 * A new invite code, drawn with a secure generator (SEC-02): 31⁸ (about 850 billion) possible
 * codes, so guessing one by trial is out of reach with the attempt limit.
 */
export function newInviteCode(random: (max: number) => number = randomInt): string {
  let code = "";
  for (let i = 0; i < INVITE_CODE_LENGTH; i += 1)
    code += INVITE_CODE_ALPHABET[random(INVITE_CODE_ALPHABET.length)];
  return code;
}
