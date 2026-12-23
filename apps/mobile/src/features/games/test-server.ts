import type { Campaign, InvitationPreview } from "@epiquest/schemas";

export const GAME_ID = "11111111-1111-4111-8111-111111111111";
export const LEA = {
  id: "22222222-2222-4222-8222-222222222222",
  email: "lea@example.com",
  displayName: "Léa",
};
export const TOM_ID = "33333333-3333-4333-8333-333333333333";
const GM_ID = "44444444-4444-4444-8444-444444444444";
const joinedAt = "2026-12-22T10:00:00.000Z";

/** A game where Léa is a player, or its GM with Tom as a player. */
export function game(myRole: "gm" | "player", changes: Partial<Campaign> = {}): Campaign {
  const isGm = myRole === "gm";
  return {
    id: GAME_ID,
    name: "La Mine perdue",
    description: "Une mine oubliée.",
    maxPlayers: 4,
    playersMoveTokens: false,
    myRole,
    members: [
      isGm
        ? { userId: LEA.id, displayName: "Léa", role: "gm", character: null, joinedAt }
        : { userId: GM_ID, displayName: "Morgane", role: "gm", character: null, joinedAt },
      isGm
        ? { userId: TOM_ID, displayName: "Tom", role: "player", character: null, joinedAt }
        : { userId: LEA.id, displayName: "Léa", role: "player", character: null, joinedAt },
    ],
    inviteCode: "K7QM2XTA",
    bans: isGm ? [] : null,
    createdAt: joinedAt,
    ...changes,
  };
}

export const invitation = (changes: Partial<InvitationPreview> = {}): InvitationPreview => ({
  name: "La Mine perdue",
  gmName: "Morgane",
  playerCount: 1,
  maxPlayers: 4,
  status: "open",
  campaignId: null,
  ...changes,
});

export const refusal = (status: number, code: string, details?: object) =>
  Response.json({ code, message: `Refused: ${code}`, details }, { status });

/** Stands in for the server: `routes` answers `"METHOD /path"`; Léa's session is always valid. */
export function fakeServer(routes: Record<string, unknown>) {
  const calls: { route: string; body: unknown }[] = [];
  jest.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    const path = String(url).replace(/^https?:\/\/[^/]+/, "");
    const route = `${init?.method ?? "GET"} ${path}`;
    if (route === "GET /auth/me") return Response.json(LEA);
    calls.push({ route, body: init?.body ? JSON.parse(String(init.body)) : null });
    if (!(route in routes)) throw new TypeError("offline");
    const answer = routes[route];
    if (answer instanceof Response) return answer.clone();
    return answer === null ? new Response(null, { status: 204 }) : Response.json(answer);
  });
  return { routes, calls };
}
