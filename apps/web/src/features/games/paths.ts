/** Addresses of the games pages, in one place. */
export const gamesPaths = {
  list: "/games",
  create: "/games/new",
  lobby: (campaignId: string) => `/games/${encodeURIComponent(campaignId)}`,
  /** The sheet of the character a member brings to the game. */
  memberSheet: (campaignId: string, userId: string) =>
    `/games/${encodeURIComponent(campaignId)}/characters/${encodeURIComponent(userId)}`,
  join: (code: string) => `/join/${encodeURIComponent(code)}`,
  gmTable: (campaignId: string) => `/campaigns/${encodeURIComponent(campaignId)}/gm`,
  playerTable: (campaignId: string) => `/campaigns/${encodeURIComponent(campaignId)}/players`,
};
