import { randomInt } from "node:crypto";

/**
 * Letters and digits of an invite code, without those that are easy to confuse when read aloud
 * or copied by hand: no I, L, O, 0 or 1.
 */
export const INVITE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const INVITE_CODE_LENGTH = 8;

/**
 * A new invite code, drawn with a secure generator: 31⁸ (about 850 billion) possible codes, so
 * guessing one by trial is out of reach with the attempt limit.
 */
export function newInviteCode(random: (max: number) => number = randomInt): string {
  let code = "";
  for (let i = 0; i < INVITE_CODE_LENGTH; i += 1)
    code += INVITE_ALPHABET[random(INVITE_ALPHABET.length)];
  return code;
}
