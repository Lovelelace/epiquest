import { DEMO_CAMPAIGN_ID, DEMO_GAME_MASTER_ID } from "./demo";

/** URL parameter that picks the demo user (`?user=demo-player-1`), at the demo table only. */
export const DEV_IDENTITY_PARAM = "user";

/**
 * Who sits at the table. A real game: the signed-in account, from the session cookie, so nothing
 * is sent (`undefined`). The demo game: the demo user named in the address (the demo GM by
 * default); the server accepts these names nowhere else.
 */
export function tableIdentityFrom(
  campaignId: string,
  searchParams: Record<string, string | string[] | undefined>,
): string | undefined {
  if (campaignId !== DEMO_CAMPAIGN_ID) return undefined;
  const value = searchParams[DEV_IDENTITY_PARAM];
  const userId = Array.isArray(value) ? value[0] : value;
  return userId !== undefined && userId.trim() !== "" ? userId : DEMO_GAME_MASTER_ID;
}

/** The player view's address, keeping the demo user for the demo table. */
export function playersViewHref(campaignId: string, demoUserId: string | undefined): string {
  const base = `/campaigns/${encodeURIComponent(campaignId)}/players`;
  if (demoUserId === undefined) return base;
  return `${base}?${new URLSearchParams({ [DEV_IDENTITY_PARAM]: demoUserId }).toString()}`;
}
