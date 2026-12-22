import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_CAMPAIGN_ID } from "@/features/table";
import { GamesHome } from "./components/GamesHome";
import { JoinInvitation } from "./components/JoinInvitation";
import { Lobby } from "./components/Lobby";
import { NewGamePage } from "./components/NewGameForm";
import {
  apiError,
  GAME_ID,
  gmGame,
  LEA_ID,
  mockApi,
  renderWithAccount,
  summary,
  TEST_ACCOUNT,
  TOM_ID,
} from "./test-support";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

/** The lobby's live connection: the tests trigger `changed` by hand. */
const socket = vi.hoisted(() => {
  const handlers = new Map<string, (payload?: unknown) => void>();
  return {
    handlers,
    on: vi.fn((event: string, handler: (payload?: unknown) => void) =>
      handlers.set(event, handler),
    ),
    timeout: () => ({ emitWithAck: vi.fn(async () => ({ ok: true })) }),
    disconnect: vi.fn(),
  };
});
vi.mock("socket.io-client", () => ({ io: () => socket }));

beforeEach(() => socket.handlers.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  router.push.mockReset();
  router.replace.mockReset();
});

describe("GamesHome", () => {
  it("lists the account's games with their role, and links lobby and table", async () => {
    mockApi(() => ({
      status: 200,
      body: [
        summary(),
        summary({ id: LEA_ID, name: "Valcombe", myRole: "player", gmName: "Axel" }),
      ],
    }));
    const { container } = renderWithAccount(<GamesHome />);
    const cards = await screen.findAllByRole("listitem");
    expect(cards).toHaveLength(2);
    expect(within(cards[0]!).getByText("Game master")).toBeTruthy();
    expect(within(cards[1]!).getByText("GM Axel · 1 / 5 players")).toBeTruthy();
    expect(
      within(cards[0]!)
        .getByRole("link", { name: /Open the lobby/ })
        .getAttribute("href"),
    ).toBe(`/games/${GAME_ID}`);
    expect(
      within(cards[1]!)
        .getByRole("link", { name: /Join the table/ })
        .getAttribute("href"),
    ).toBe(`/campaigns/${LEA_ID}/players`);
    expect(screen.getByRole("link", { name: "Create a game" }).getAttribute("href")).toBe(
      "/games/new",
    );
    expect((await axe.run(container)).violations).toEqual([]);
  });

  it("says when there is no game yet", async () => {
    mockApi(() => ({ status: 200, body: [] }));
    renderWithAccount(<GamesHome />);
    expect(await screen.findByText(/You have no game yet/)).toBeTruthy();
  });

  it("opens a code typed by hand, and refuses what cannot be a code", async () => {
    mockApi(() => ({ status: 200, body: [] }));
    renderWithAccount(<GamesHome />);
    const field = await screen.findByLabelText("Join with a code");
    fireEvent.change(field, { target: { value: "abc" } });
    fireEvent.click(screen.getByRole("button", { name: "Join" }));
    expect(screen.getByText(/A code has 8 letters and digits/)).toBeTruthy();
    fireEvent.change(field, { target: { value: "k7qm-2xta" } });
    fireEvent.click(screen.getByRole("button", { name: "Join" }));
    expect(router.push).toHaveBeenCalledWith("/join/K7QM2XTA");
  });

  it("asks a visitor to sign in, and keeps the demo game", async () => {
    mockApi(() => ({ status: 500 }), { signedIn: false });
    renderWithAccount(<GamesHome />);
    const signIn = await screen.findByRole("link", { name: "Sign in" });
    expect(signIn.getAttribute("href")).toBe("/sign-in?next=%2Fgames");
    expect(
      screen.getByRole("link", { name: "Open the table (GM view)" }).getAttribute("href"),
    ).toBe(`/campaigns/${DEMO_CAMPAIGN_ID}/gm`);
  });
});

describe("NewGamePage", () => {
  it("needs a name, then creates the game and opens its lobby", async () => {
    const calls = mockApi(() => ({ status: 201, body: gmGame() }));
    renderWithAccount(<NewGamePage />);
    const create = await screen.findByRole("button", { name: "Create the game" });
    fireEvent.click(create);
    expect(screen.getByText(/Give the game a name/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "La Mine" } });
    fireEvent.change(screen.getByLabelText("Maximum players"), { target: { value: "3" } });
    fireEvent.click(screen.getByLabelText("Players move their own token"));
    fireEvent.click(create);
    await waitFor(() => expect(router.push).toHaveBeenCalledWith(`/games/${GAME_ID}`));
    expect(calls.find((call) => call.method === "POST")?.body).toEqual({
      name: "La Mine",
      description: "",
      maxPlayers: 3,
      playersMoveTokens: true,
    });
  });
});

describe("Lobby", () => {
  it("gives the GM the member actions, behind a confirmation", async () => {
    let game = gmGame();
    const calls = mockApi((path, method) => {
      if (method === "POST" && path.endsWith("/bans")) {
        game = gmGame({ members: game.members.slice(0, 1) });
        return { status: 200, body: game };
      }
      return { status: 200, body: game };
    });
    const { container } = renderWithAccount(<Lobby campaignId={GAME_ID} />);
    expect(await screen.findByRole("heading", { level: 1, name: "La Mine perdue" })).toBeTruthy();
    expect(screen.getByText("K7QM-2XTA")).toBeTruthy();
    expect(screen.getByText("(you)")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open the player view" })).toBeTruthy();
    expect((await axe.run(container)).violations).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: "Remove and block Léa" }));
    expect(screen.getByRole("dialog", { name: "Remove and block Léa?" })).toBeTruthy();
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Remove and block" }),
    );
    await waitFor(() => expect(screen.queryByText("Léa")).toBeNull());
    expect(
      calls.some(
        (call) =>
          call.path === `/campaigns/${GAME_ID}/bans` &&
          (call.body as { userId: string }).userId === LEA_ID,
      ),
    ).toBe(true);
    expect(screen.getByText("Léa was removed and blocked.")).toBeTruthy();
  });

  it("lists blocked players for the GM and unblocks them", async () => {
    const calls = mockApi((_path, method) =>
      method === "DELETE" ? { status: 204 } : { status: 200, body: gmGame() },
    );
    renderWithAccount(<Lobby campaignId={GAME_ID} />);
    fireEvent.click(await screen.findByRole("button", { name: "Unblock Tom" }));
    await waitFor(() =>
      expect(
        calls.some(
          (call) =>
            call.method === "DELETE" && call.path === `/campaigns/${GAME_ID}/bans/${TOM_ID}`,
        ),
      ).toBe(true),
    );
  });

  it("shows a player the settings read-only and lets them leave", async () => {
    const playerGame = gmGame({
      myRole: "player",
      bans: null,
      members: [
        {
          userId: LEA_ID,
          displayName: "Léa",
          role: "gm",
          character: null,
          joinedAt: "2026-12-02T10:00:00.000Z",
        },
        {
          userId: TEST_ACCOUNT.id,
          displayName: "Morgane",
          role: "player",
          character: null,
          joinedAt: "2026-12-03T10:00:00.000Z",
        },
      ],
    });
    const calls = mockApi((_path, method) =>
      method === "DELETE" ? { status: 204 } : { status: 200, body: playerGame },
    );
    renderWithAccount(<Lobby campaignId={GAME_ID} />);
    expect(await screen.findByRole("link", { name: "Join the table" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Make GM/ })).toBeNull();
    expect(screen.queryByLabelText("Name")).toBeNull();
    expect(screen.queryByText("Blocked players")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Leave the game" }));
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Leave the game" }),
    );
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/games"));
    expect(
      calls.some(
        (call) => call.method === "DELETE" && call.path.endsWith(`/members/${TEST_ACCOUNT.id}`),
      ),
    ).toBe(true);
  });

  it("lets a player choose their character, and links the others' sheets", async () => {
    const elara = {
      id: GAME_ID,
      name: "Elara",
      level: 1,
      species: { slug: "high-elf", name: "High Elf" },
      class: { slug: "wizard", name: "Wizard" },
    };
    const joinedAt = "2026-12-03T10:00:00.000Z";
    const player = { role: "player" as const, joinedAt };
    const game = gmGame({
      myRole: "player",
      bans: null,
      members: [
        { ...player, userId: TEST_ACCOUNT.id, displayName: "Morgane", character: null },
        { ...player, userId: LEA_ID, displayName: "Léa", character: { ...elara, name: "Mira" } },
      ],
    });
    const calls = mockApi((path) => ({
      status: 200,
      body: path === "/characters" ? [elara] : game,
    }));
    const { container } = renderWithAccount(<Lobby campaignId={GAME_ID} />);
    fireEvent.change(await screen.findByLabelText("Character"), { target: { value: elara.id } });
    fireEvent.click(screen.getByRole("button", { name: "Save my choice" }));
    expect(await screen.findByText("You play Elara in this game.")).toBeTruthy();
    expect(calls).toContainEqual({
      path: `/campaigns/${GAME_ID}/character`,
      method: "PUT",
      body: { characterId: elara.id },
    });
    expect(screen.getByRole("link", { name: "Mira" }).getAttribute("href")).toBe(
      `/games/${GAME_ID}/characters/${LEA_ID}`,
    );
    expect(screen.getByText("No character chosen yet")).toBeTruthy();
    expect((await axe.run(container)).violations).toEqual([]);
  });

  it("reads the game again when the server says it changed, and says so when removed", async () => {
    let answer: { status: number; body?: unknown } = {
      status: 200,
      body: gmGame({ myRole: "player", bans: null }),
    };
    mockApi(() => answer);
    renderWithAccount(<Lobby campaignId={GAME_ID} />);
    await screen.findByRole("heading", { level: 1 });
    answer = apiError(404, "CAMPAIGN_NOT_FOUND");
    socket.handlers.get("lobby:changed")?.({ campaignId: GAME_ID });
    expect(await screen.findByText("You are no longer in this game.")).toBeTruthy();
  });

  it("saves the GM's settings", async () => {
    const calls = mockApi((_path, method) => ({
      status: 200,
      body: method === "PATCH" ? gmGame({ name: "Nouveau" }) : gmGame(),
    }));
    renderWithAccount(<Lobby campaignId={GAME_ID} />);
    fireEvent.change(await screen.findByLabelText("Name"), { target: { value: "Nouveau" } });
    fireEvent.click(screen.getByRole("button", { name: "Save the settings" }));
    expect(await screen.findByText("Saved.")).toBeTruthy();
    expect(calls.find((call) => call.method === "PATCH")?.body).toMatchObject({ name: "Nouveau" });
  });
});

describe("JoinInvitation", () => {
  const preview = (status: string) => ({
    status: 200,
    body: {
      name: "La Mine perdue",
      gmName: "Axel",
      playerCount: 2,
      maxPlayers: 5,
      status,
      campaignId: status === "member" ? GAME_ID : null,
    },
  });

  it("shows the game, joins it and opens the lobby", async () => {
    mockApi((path, method) =>
      method === "POST" ? { status: 200, body: gmGame() } : preview("open"),
    );
    const { container } = renderWithAccount(<JoinInvitation code="k7qm-2xta" />);
    expect(await screen.findByRole("heading", { name: "La Mine perdue" })).toBeTruthy();
    expect(screen.getByText("2 / 5 — 3 seats left")).toBeTruthy();
    expect((await axe.run(container)).violations).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Join the game" }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith(`/games/${GAME_ID}`));
  });

  it("sends a visitor to sign in, then back to the invitation", async () => {
    mockApi(() => preview("open"), { signedIn: false });
    renderWithAccount(<JoinInvitation code="K7QM2XTA" />);
    const signIn = await screen.findByRole("link", { name: "Sign in to join" });
    expect(signIn.getAttribute("href")).toBe("/sign-in?next=%2Fjoin%2FK7QM2XTA");
  });

  it("sends a member straight to the lobby", async () => {
    mockApi(() => preview("member"));
    renderWithAccount(<JoinInvitation code="K7QM2XTA" />);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith(`/games/${GAME_ID}`));
  });

  it("explains a full game, a block and a wrong code", async () => {
    mockApi(() => preview("full"));
    renderWithAccount(<JoinInvitation code="K7QM2XTA" />);
    expect(await screen.findByText("This game is full.")).toBeTruthy();
    cleanup();

    mockApi(() => preview("banned"));
    renderWithAccount(<JoinInvitation code="K7QM2XTA" />);
    expect(await screen.findByText("The GM removed you from this game.")).toBeTruthy();
    cleanup();

    mockApi(() => apiError(404, "INVITE_NOT_FOUND"));
    renderWithAccount(<JoinInvitation code="K7QM2XTB" />);
    expect(await screen.findByRole("heading", { name: "Invitation not found" })).toBeTruthy();
    expect(screen.getByLabelText("Try another code")).toBeTruthy();
  });

  it("tells how long to wait after too many wrong codes", async () => {
    mockApi(() => apiError(429, "TOO_MANY_ATTEMPTS", "Too many", { retryAfterSeconds: 700 }));
    renderWithAccount(<JoinInvitation code="K7QM2XTB" />);
    expect(await screen.findByText("Try again in 12 minutes.")).toBeTruthy();
  });
});
