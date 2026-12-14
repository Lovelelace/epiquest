import { DEMO_GAME_MASTER_ID } from "./demo";

/** URL parameter that picks the demo user (`?user=demo-player-1`). */
export const DEV_IDENTITY_PARAM = "user";

/**
 * Temporary identity until accounts exist (feature 3): it is read from the URL and sent as is to
 * the server. It provides no security whatsoever.
 */
export function devIdentityFrom(
  searchParams: Record<string, string | string[] | undefined>,
): string {
  const value = searchParams[DEV_IDENTITY_PARAM];
  const userId = Array.isArray(value) ? value[0] : value;
  return userId !== undefined && userId.trim() !== "" ? userId : DEMO_GAME_MASTER_ID;
}
