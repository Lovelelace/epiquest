/** Addresses of the games pages, in one place. */
export const gamesPaths = {
  list: "/games",
  create: "/games/new",
  lobby: (campaignId: string) => `/games/${encodeURIComponent(campaignId)}`,
  join: (code: string) => `/join/${encodeURIComponent(code)}`,
  gmTable: (campaignId: string) => `/campaigns/${encodeURIComponent(campaignId)}/gm`,
  playerTable: (campaignId: string) => `/campaigns/${encodeURIComponent(campaignId)}/players`,
};

/** `/sign-in?next=…`: the sign-in page sends the person back here afterwards. */
export const signInThenBack = (path: string) => `/sign-in?next=${encodeURIComponent(path)}`;
export const signUpThenBack = (path: string) => `/sign-up?next=${encodeURIComponent(path)}`;
