import type { PlayerTableView } from "@epiquest/schemas";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import { AccessibilityInfo } from "react-native";
import { io } from "socket.io-client";
import { AccountProvider } from "../account";
import { TableScreen } from ".";

const GAME_ID = "11111111-1111-4111-8111-111111111111";
const LEA = {
  id: "22222222-2222-4222-8222-222222222222",
  email: "lea@example.com",
  displayName: "Léa",
};

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn() }),
  useLocalSearchParams: () => ({ id: "11111111-1111-4111-8111-111111111111" }),
}));
jest.mock("expo-keep-awake", () => ({ useKeepAwake: jest.fn() }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => "token"),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));
jest.mock("socket.io-client", () => ({ io: jest.fn() }));

const token = (id: number, changes: Partial<PlayerTableView["tokens"][number]>) => ({
  id: `44444444-4444-4444-8444-44444444444${id}`,
  name: "Goblin Scout",
  kind: "creature" as const,
  position: { column: 1, row: 1 },
  health: { type: "approximate" as const, status: "bloodied" as const },
  conditions: [],
  isMine: false,
  movement: null,
  ...changes,
});
const goblin = token(1, {});
const lyra = token(2, {
  name: "Lyra",
  kind: "character",
  position: { column: 0, row: 0 },
  health: { type: "exact", current: 9, maximum: 12 },
  conditions: ["prone"],
  isMine: true,
  movement: { speed: 30, left: 30 },
});

const view = (changes: Partial<PlayerTableView> = {}): PlayerTableView => ({
  campaignId: GAME_ID,
  revision: 3,
  map: {
    name: "Ruined Clearing",
    columns: 10,
    rows: 8,
    walls: [{ orientation: "vertical", column: 1, row: 0, door: { isOpen: false } }],
    background: null,
  },
  tokens: [goblin, lyra],
  revealedCells: [{ column: 0, row: 0 }],
  rolls: [],
  combat: null,
  chat: [],
  templates: [],
  handouts: [],
  playersMoveTokens: false,
  ...changes,
});

/** Stands in for the connection: `receive` is a message from the server. */
function fakeSocket(answer: unknown = { ok: true }) {
  const handlers: Record<string, (payload?: unknown) => void> = {};
  const socket = {
    connected: true,
    on: (event: string, handler: (payload?: unknown) => void) => {
      handlers[event] = handler;
    },
    timeout: () => socket,
    emitWithAck: jest.fn(async () => answer),
    connect: jest.fn(),
    disconnect: jest.fn(),
  };
  jest.mocked(io).mockReturnValue(socket as never);
  const receive = (event: string, payload?: unknown) => act(async () => handlers[event]?.(payload));
  return { socket, receive };
}

const show = async () => {
  await render(
    <AccountProvider>
      <TableScreen />
    </AccountProvider>,
  );
  await screen.findByText(/table…$/);
};

let announce: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(SecureStore.getItemAsync).mockResolvedValue("token");
  jest.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(LEA));
  announce = jest
    .spyOn(AccessibilityInfo, "announceForAccessibility")
    .mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe("Game table", () => {
  it("joins the players' room and shows the map in words, own token first", async () => {
    const { socket, receive } = fakeSocket();
    await show();
    await receive("connect");
    expect(socket.emitWithAck).toHaveBeenCalledWith("table:join", {
      campaignId: GAME_ID,
      audience: "players",
    });
    await receive("table:player-view", view());
    expect(screen.getByRole("header", { name: "Ruined Clearing" })).toBeOnTheScreen();
    const labels = screen
      .getAllByRole("button", { name: /column/ })
      .map((button) => button.props.accessibilityLabel);
    expect(labels).toEqual([
      "Lyra (yours). Character. column 1, row 1. 9 / 12 HP. Prone",
      "Goblin Scout. Creature. column 2, row 2. Bloodied",
    ]);
    await fireEvent.press(screen.getByRole("button", { name: "Walls and doors (1)" }));
    expect(screen.getByText("Closed door between columns 1 and 2, row 1")).toBeOnTheScreen();
  });

  it("follows the game, has the changes read aloud and ignores a late view", async () => {
    const { receive } = fakeSocket();
    await show();
    await receive("table:player-view", view());
    const combat = {
      round: 2,
      currentTokenId: goblin.id,
      combatants: [{ tokenId: goblin.id, initiative: 12 }],
    };
    const moved = { ...lyra, position: { column: 3, row: 0 } };
    await receive("table:player-view", view({ revision: 5, tokens: [goblin, moved], combat }));
    expect(screen.getByText("Round 2: Goblin Scout's turn.")).toBeOnTheScreen();
    expect(announce).toHaveBeenLastCalledWith(
      "Lyra moves to column 4, row 1. Round 2: Goblin Scout's turn.",
    );
    await receive("table:player-view", view({ revision: 4 }));
    expect(screen.getByText("Round 2: Goblin Scout's turn.")).toBeOnTheScreen();
  });

  it("keeps the map while the connection is lost, and joins again", async () => {
    const { socket, receive } = fakeSocket();
    await show();
    await receive("connect");
    await receive("table:player-view", view());
    await receive("disconnect");
    expect(screen.getByText("Connection lost: trying again…")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Ruined Clearing" })).toBeOnTheScreen();
    await receive("connect");
    expect(socket.emitWithAck).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("Connection lost: trying again…")).toBeNull();
  });

  it("explains a refusal, and hides the table from a removed player", async () => {
    const error = { code: "NOT_A_MEMBER", message: "You are not a member of this campaign." };
    const { socket, receive } = fakeSocket();
    await show();
    await receive("table:player-view", view());
    await receive("table:access-lost", { error });
    expect(screen.getByText(error.message)).toBeOnTheScreen();
    expect(screen.queryByText("Ruined Clearing")).toBeNull();
    expect(socket.disconnect).toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(io).toHaveBeenCalledTimes(2);
  });

  it("zooms with the buttons and finds a token on the map", async () => {
    const { receive } = fakeSocket();
    await show();
    await receive("table:player-view", view({ map: { ...view().map, columns: 30, rows: 20 } }));
    const box = () => {
      const { minX, minY, vbWidth } = screen
        .getByTestId("map")
        .queryAll((node) => node.props.vbWidth !== undefined)[0]!.props;
      return { minX, minY, vbWidth };
    };
    const whole = box();
    expect(whole).toMatchObject({ minX: 0, vbWidth: 3000 });
    await fireEvent.press(screen.getByRole("button", { name: "Zoom in" }));
    expect(box().vbWidth).toBeLessThan(whole.vbWidth);
    await fireEvent.press(screen.getByRole("button", { name: "Whole map" }));
    expect(box()).toEqual(whole);
    await fireEvent.press(screen.getByRole("button", { name: /^Goblin Scout/ }));
    expect(box().vbWidth).toBeLessThan(whole.vbWidth);
  });
});
