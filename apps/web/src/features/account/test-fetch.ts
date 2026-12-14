import { vi } from "vitest";

export const TEST_ACCOUNT = {
  id: "33333333-3333-4333-8333-333333333333",
  email: "mj@epiquest.fr",
  displayName: "Morgane",
};

type Reply = { status: number; body?: unknown };

/** Remplace `fetch` : chaque appel reçoit la réponse de `route(chemin, méthode, corps)`. */
export function mockFetch(route: (path: string, method: string, body: unknown) => Reply) {
  const calls: { path: string; method: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const path = new URL(url).pathname;
      const method = init.method ?? "GET";
      const body = typeof init.body === "string" ? JSON.parse(init.body) : undefined;
      calls.push({ path, method, body });
      const reply = route(path, method, body);
      return new Response(reply.body === undefined ? null : JSON.stringify(reply.body), {
        status: reply.status,
        headers: { "Content-Type": "application/json" },
      });
    }),
  );
  return calls;
}
