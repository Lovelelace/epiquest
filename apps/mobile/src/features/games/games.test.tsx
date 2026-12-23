import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import type { ReactElement } from "react";
import { Alert, type AlertButton, Share } from "react-native";
import { io } from "socket.io-client";
import { setSessionToken } from "../../shared/api";
import { AccountProvider } from "../account";
import { ELARA } from "../characters/test-character";
import { GamesScreen, InvitationScreen, LobbyScreen, MemberSheetScreen, NewGameScreen } from ".";
import { inviteCodeFrom, invitationMessage } from "./invitation";
import { fakeServer, game, GAME_ID, invitation, LEA, refusal, TOM_ID } from "./test-server";

const mockRouter = { push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => {
  const { useEffect } = jest.requireActual<typeof import("react")>("react");
  return {
    useRouter: () => mockRouter,
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));
jest.mock("socket.io-client", () => ({ io: jest.fn() }));

const mockSocket = {
  handlers: {} as Record<string, (payload?: unknown) => void>,
  on(event: string, handler: (payload?: unknown) => void) {
    this.handlers[event] = handler;
  },
  timeout: () => mockSocket,
  emitWithAck: jest.fn(async () => ({ ok: true })),
  disconnect: jest.fn(),
};

const show = (ui: ReactElement) => render(<AccountProvider>{ui}</AccountProvider>);
const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));
const lobby = { pathname: "/games/[id]", params: { id: GAME_ID } };

/** Answers the phone's confirmation dialog with one of its buttons. */
const answerDialog = (label: string) =>
  jest.spyOn(Alert, "alert").mockImplementation((_title, _message, buttons) => {
    (buttons as AlertButton[]).find((button) => button.text === label)?.onPress?.();
  });

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(io).mockReturnValue(mockSocket as never);
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue("token");
  setSessionToken(null);
  mockParams = {};
});
afterEach(() => jest.restoreAllMocks());

describe("Invite codes", () => {
  it("are found in a code, a link or a message", () => {
    expect(inviteCodeFrom(" k7qm-2xta ")).toBe("K7QM2XTA");
    expect(inviteCodeFrom("https://epiquest.example/join/K7QM2XTA?utm=1")).toBe("K7QM2XTA");
    expect(inviteCodeFrom("Come! http://10.0.0.2:3001/join/k7qm2xta ok?")).toBe("K7QM2XTA");
    expect(inviteCodeFrom("K7QM")).toBeNull();
    expect(inviteCodeFrom("https://epiquest.example/games")).toBeNull();
  });

  it("are shared with the link when the website's address is known", () => {
    expect(invitationMessage(game("gm"), "K7QM2XTA", undefined)).toBe(
      "Join “La Mine perdue” on EpiQuest with the code K7QM-2XTA.",
    );
    expect(invitationMessage(game("gm"), "K7QM2XTA", "https://epiquest.example/")).toMatch(
      /\nhttps:\/\/epiquest\.example\/join\/K7QM2XTA$/,
    );
  });

  it("read the message the app shares itself", () => {
    const message = invitationMessage(game("gm"), "K7QM2XTA", "https://epiquest.example");
    expect(inviteCodeFrom(message)).toBe("K7QM2XTA");
    expect(inviteCodeFrom(invitationMessage(game("gm"), "K7QM2XTA", undefined))).toBe("K7QM2XTA");
  });
});

describe("My games", () => {
  it("lists the games and opens a lobby", async () => {
    const { id, name, description, maxPlayers } = game("player");
    fakeServer({
      "GET /campaigns": [
        { id, name, description, maxPlayers, myRole: "player", gmName: "Morgane", playerCount: 1 },
      ],
    });
    await show(<GamesScreen />);
    expect(await screen.findByText("GM: Morgane · 1 of 4 players")).toBeOnTheScreen();
    await press("Open the lobby of La Mine perdue");
    expect(mockRouter.push).toHaveBeenCalledWith(lobby);
  });

  it("opens an invitation from a pasted link, also without an account", async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(null);
    fakeServer({});
    await show(<GamesScreen />);
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeOnTheScreen();
    const field = screen.getByLabelText("Join with a code or a link");
    await fireEvent.changeText(field, "nope");
    await press("See the invitation");
    expect(screen.getByText(/A code has 8 letters and digits/)).toBeOnTheScreen();
    await fireEvent.changeText(field, "https://epiquest.example/join/K7QM2XTA");
    await press("See the invitation");
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/join/[code]",
      params: { code: "K7QM2XTA" },
    });
  });

  it("creates a game and opens its lobby", async () => {
    const { calls } = fakeServer({ "POST /campaigns": game("gm") });
    await show(<NewGameScreen />);
    await screen.findByLabelText("Name");
    await press("Create the game");
    expect(screen.getByText("Give the game a name.")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Name"), " La Mine perdue ");
    await press("Increase the maximum number of players");
    await press("Create the game");
    await act(async () => undefined);
    expect(calls).toEqual([
      {
        route: "POST /campaigns",
        body: { name: "La Mine perdue", description: "", maxPlayers: 6, playersMoveTokens: false },
      },
    ]);
    expect(mockRouter.replace).toHaveBeenCalledWith(lobby);
  });
});

describe("Invitation", () => {
  const PREVIEW = "GET /invitations/K7QM2XTA";
  const JOIN = "POST /invitations/K7QM2XTA/join";
  beforeEach(() => {
    mockParams = { code: "K7QM2XTA" };
  });

  it("shows the game, then joins it", async () => {
    fakeServer({ [PREVIEW]: invitation(), [JOIN]: game("player") });
    await show(<InvitationScreen />);
    expect(await screen.findByRole("header", { name: "La Mine perdue" })).toBeOnTheScreen();
    expect(screen.getByText("1 of 4 (3 seats left)")).toBeOnTheScreen();
    await press("Join the game");
    await act(async () => undefined);
    expect(mockRouter.replace).toHaveBeenCalledWith(lobby);
  });

  it("shows the game to a visitor, who signs in to join", async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValue(null);
    fakeServer({ [PREVIEW]: invitation() });
    await show(<InvitationScreen />);
    expect(await screen.findByRole("header", { name: "La Mine perdue" })).toBeOnTheScreen();
    await press("Sign in");
    expect(mockRouter.push).toHaveBeenCalledWith("/sign-in");
  });

  it("takes a member straight to the lobby", async () => {
    fakeServer({ [PREVIEW]: invitation({ status: "member", campaignId: GAME_ID }) });
    await show(<InvitationScreen />);
    await screen.findByText(/opening its lobby/);
    expect(mockRouter.replace).toHaveBeenCalledWith(lobby);
  });

  it("says when the game got full in the meantime", async () => {
    const { routes } = fakeServer({ [PREVIEW]: invitation() });
    await show(<InvitationScreen />);
    await screen.findByRole("button", { name: "Join the game" });
    routes[JOIN] = refusal(409, "CAMPAIGN_FULL");
    routes[PREVIEW] = invitation({ status: "full", playerCount: 4 });
    await press("Join the game");
    expect(await screen.findByText("This game is full.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Join the game" })).toBeNull();
  });

  it.each([
    ["a blocked player", invitation({ status: "banned" }), "The GM removed you from this game."],
    ["a wrong code", refusal(404, "INVITE_NOT_FOUND"), "Invitation not found"],
    [
      "too many codes",
      refusal(429, "TOO_MANY_ATTEMPTS", { retryAfterSeconds: 130 }),
      "Try again in 3 minutes.",
    ],
  ])("explains %s", async (_case, answer, text) => {
    fakeServer({ [PREVIEW]: answer });
    await show(<InvitationScreen />);
    expect(await screen.findByText(text)).toBeOnTheScreen();
  });
});

describe("Lobby", () => {
  const GAME = `GET /campaigns/${GAME_ID}`;
  beforeEach(() => {
    mockParams = { id: GAME_ID };
  });

  it("shows a player the game, without the GM's actions", async () => {
    fakeServer({ [GAME]: game("player") });
    const share = jest
      .spyOn(Share, "share")
      .mockResolvedValue({ action: "sharedAction", activityType: undefined });
    await show(<LobbyScreen />);
    expect(await screen.findByText("K7QM-2XTA")).toBeOnTheScreen();
    expect(screen.getByText("Léa (you)")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "New code" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Change the settings" })).toBeNull();
    await press("Share the invitation");
    expect(share).toHaveBeenCalledWith({ message: expect.stringContaining("K7QM-2XTA") });
  });

  it("reads the game again when it changes, and says when the player is out", async () => {
    const { routes } = fakeServer({ [GAME]: game("player") });
    await show(<LobbyScreen />);
    await screen.findByText("1 of 4 players");
    routes[GAME] = game("player", { maxPlayers: 6 });
    await act(async () => mockSocket.handlers["lobby:changed"]?.({ campaignId: GAME_ID }));
    expect(await screen.findByText("1 of 6 players")).toBeOnTheScreen();
    routes[GAME] = refusal(404, "CAMPAIGN_NOT_FOUND");
    await act(async () => mockSocket.handlers["lobby:changed"]?.({ campaignId: GAME_ID }));
    expect(await screen.findByText("You are no longer in La Mine perdue.")).toBeOnTheScreen();
  });

  it("identifies the live connection with the session, and catches up after a cut", async () => {
    const { calls } = fakeServer({ [GAME]: game("player") });
    await show(<LobbyScreen />);
    await screen.findByText("K7QM-2XTA");
    const { auth } = jest.mocked(io).mock.lastCall?.[1] as unknown as {
      auth: (send: (data: object) => void) => void;
    };
    const send = jest.fn();
    auth(send);
    expect(send).toHaveBeenCalledWith({ token: "token" });
    const reads = () => calls.filter(({ route }) => route === GAME).length;
    await act(async () => mockSocket.handlers["connect"]?.());
    expect(reads()).toBe(1);
    await act(async () => mockSocket.handlers["connect"]?.());
    expect(reads()).toBe(2);
  });

  it("asks before leaving", async () => {
    const LEAVE = `DELETE /campaigns/${GAME_ID}/members/${LEA.id}`;
    const { calls } = fakeServer({ [GAME]: game("player"), [LEAVE]: null });
    await show(<LobbyScreen />);
    await screen.findByText("K7QM-2XTA");
    answerDialog("Cancel");
    await press("Leave the game");
    expect(calls.map(({ route }) => route)).not.toContain(LEAVE);
    answerDialog("Leave the game");
    await press("Leave the game");
    await act(async () => undefined);
    expect(calls.map(({ route }) => route)).toContain(LEAVE);
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/games");
  });

  const ELARA_SUMMARY = {
    id: ELARA.id,
    name: "Elara",
    level: 1,
    species: { slug: "high-elf", name: "High Elf" },
    class: { slug: "wizard", name: "Wizard" },
  };
  /** Léa's game, once she plays Elara. */
  const played = () => {
    const [gm, lea] = game("player").members;
    return game("player", { members: [gm!, { ...lea!, character: ELARA_SUMMARY }] });
  };

  it("brings one of the player's characters, whose sheet everyone can read", async () => {
    const CHOOSE = `PUT /campaigns/${GAME_ID}/character`;
    const { routes, calls } = fakeServer({
      [GAME]: game("player"),
      "GET /characters": [ELARA_SUMMARY],
      [CHOOSE]: played(),
    });
    await show(<LobbyScreen />);
    expect(await screen.findByText("Player, no character chosen yet")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByRole("button", { name: "Choose a character" }));
    routes[GAME] = played();
    await fireEvent.press(screen.getByRole("radio", { name: "Elara" }));
    expect(await screen.findByText("You play Elara in this game.")).toBeOnTheScreen();
    expect(calls).toContainEqual({ route: CHOOSE, body: { characterId: ELARA.id } });
    await press("See the sheet of Elara");
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/games/[id]/characters/[userId]",
      params: { id: GAME_ID, userId: LEA.id },
    });
  });

  it("offers to create a character to a player who has none", async () => {
    fakeServer({ [GAME]: game("player"), "GET /characters": [] });
    await show(<LobbyScreen />);
    await fireEvent.press(await screen.findByRole("button", { name: "Create a character" }));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/characters");
  });

  it("shows the sheet a member brings", async () => {
    mockParams = { id: GAME_ID, userId: TOM_ID };
    fakeServer({ [`GET /campaigns/${GAME_ID}/members/${TOM_ID}/character`]: ELARA });
    await show(<MemberSheetScreen />);
    expect(await screen.findByRole("header", { name: "Elara" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Armor Class: 12")).toBeOnTheScreen();
  });

  it("lets the GM block a player, then unblock them", async () => {
    const ban = { userId: TOM_ID, displayName: "Tom", bannedAt: "2026-12-22T11:00:00.000Z" };
    const blocked = game("gm", { bans: [ban] });
    const { routes, calls } = fakeServer({
      [GAME]: game("gm"),
      [`POST /campaigns/${GAME_ID}/bans`]: blocked,
      [`DELETE /campaigns/${GAME_ID}/bans/${TOM_ID}`]: null,
    });
    await show(<LobbyScreen />);
    await screen.findByText("K7QM-2XTA");
    await press("Manage Tom");
    routes[GAME] = blocked;
    answerDialog("Remove and block");
    await press("Remove and block: Tom");
    expect(await screen.findByText("Tom was removed and blocked.")).toBeOnTheScreen();
    expect(calls).toContainEqual({
      route: `POST /campaigns/${GAME_ID}/bans`,
      body: { userId: TOM_ID },
    });
    await press("Unblock Tom");
    expect(await screen.findByText("Tom was unblocked.")).toBeOnTheScreen();
  });

  it("lets the GM change the settings and says when the server refuses", async () => {
    const { routes, calls } = fakeServer({ [GAME]: game("gm") });
    await show(<LobbyScreen />);
    await screen.findByText("K7QM-2XTA");
    await press("Change the settings");
    await fireEvent.press(screen.getByRole("checkbox", { name: "Players move their own token" }));
    routes[`PATCH /campaigns/${GAME_ID}`] = refusal(409, "MAX_PLAYERS_TOO_LOW");
    await press("Save the settings");
    expect(await screen.findByText("Refused: MAX_PLAYERS_TOO_LOW")).toBeOnTheScreen();
    routes[`PATCH /campaigns/${GAME_ID}`] = game("gm", { playersMoveTokens: true });
    await press("Save the settings");
    expect(await screen.findByText("Settings saved.")).toBeOnTheScreen();
    expect(calls).toContainEqual({
      route: `PATCH /campaigns/${GAME_ID}`,
      body: expect.objectContaining({ playersMoveTokens: true }),
    });
  });
});
