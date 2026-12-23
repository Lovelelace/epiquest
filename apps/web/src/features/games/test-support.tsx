import type { Campaign, CampaignSummary } from "@epiquest/schemas";
import { render, type RenderResult } from "@testing-library/react";
import type { ReactNode } from "react";
import { AccountProvider } from "@/features/account";
import { mockFetch, TEST_ACCOUNT } from "@/features/account/test-fetch";

export { TEST_ACCOUNT };

export const GAME_ID = "11111111-1111-4111-8111-111111111111";
export const LEA_ID = "22222222-2222-4222-8222-222222222222";
export const TOM_ID = "44444444-4444-4444-8444-444444444444";

/** A game seen by its GM (the test account) with Léa as a player and Tom blocked. */
export function gmGame(overrides: Partial<Campaign> = {}): Campaign {
  return {
    id: GAME_ID,
    name: "La Mine perdue",
    description: "A wagon, a mine.",
    maxPlayers: 5,
    playersMoveTokens: false,
    myRole: "gm",
    members: [
      {
        userId: TEST_ACCOUNT.id,
        displayName: "Morgane",
        role: "gm",
        character: null,
        joinedAt: "2026-12-02T10:00:00.000Z",
      },
      {
        userId: LEA_ID,
        displayName: "Léa",
        role: "player",
        character: null,
        joinedAt: "2026-12-03T10:00:00.000Z",
      },
    ],
    inviteCode: "K7QM2XTA",
    bans: [{ userId: TOM_ID, displayName: "Tom", bannedAt: "2026-12-04T10:00:00.000Z" }],
    createdAt: "2026-12-02T10:00:00.000Z",
    ...overrides,
  };
}

export const summary = (overrides: Partial<CampaignSummary> = {}): CampaignSummary => ({
  id: GAME_ID,
  name: "La Mine perdue",
  description: "A wagon, a mine.",
  myRole: "gm",
  gmName: "Morgane",
  playerCount: 1,
  maxPlayers: 5,
  ...overrides,
});

type Route = (path: string, method: string, body: unknown) => { status: number; body?: unknown };

/** Mocks the API: `/auth/me` answers as signed in (or not); every other call goes to `route`. */
export function mockApi(route: Route, { signedIn = true } = {}) {
  return mockFetch((path, method, body) => {
    if (path === "/auth/me")
      return signedIn
        ? { status: 200, body: TEST_ACCOUNT }
        : { status: 401, body: { code: "UNAUTHENTICATED", message: "" } };
    return route(path, method, body);
  });
}

export const apiError = (status: number, code: string, message = code, details?: unknown) => ({
  status,
  body: { code, message, details },
});

export const renderWithAccount = (ui: ReactNode): RenderResult =>
  render(<AccountProvider>{ui}</AccountProvider>);
