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
    emitWithAck: jest.fn(async (): Promise<unknown> => answer),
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

  it("shows the map's picture, and keeps it while the next one loads", async () => {
    const { receive } = fakeSocket();
    await show();
    const withPicture = (revision: number, version: string) =>
      view({ revision, map: { ...view().map, background: { version } } });
    const pictures = () => screen.getAllByTestId("map-picture");
    await receive("table:player-view", withPicture(3, "a".repeat(16)));
    expect(pictures()).toHaveLength(1);
    expect(pictures()[0]?.props.source).toMatchObject({
      uri: expect.stringContaining(
        `/campaigns/${GAME_ID}/table/background?version=${"a".repeat(16)}`,
      ),
      headers: { Authorization: "Bearer token" },
    });
    await fireEvent(pictures()[0]!, "load");

    await receive("table:player-view", withPicture(4, "b".repeat(16)));
    expect(pictures()).toHaveLength(2);
    await fireEvent(pictures()[1]!, "load");
    expect(pictures()).toHaveLength(1);
    expect(pictures()[0]?.props.source.uri).toContain("b".repeat(16));

    // Another map: nothing of the previous one stays.
    await receive(
      "table:player-view",
      view({ revision: 5, map: { ...view().map, columns: 12, background: null } }),
    );
    expect(screen.queryByTestId("map-picture")).toBeNull();
  });

  it("asks for a picture again when it could not load", async () => {
    const { receive } = fakeSocket();
    await show();
    await receive(
      "table:player-view",
      view({ map: { ...view().map, background: { version: "a".repeat(16) } } }),
    );
    const failed = screen.getByTestId("map-picture");
    jest.useFakeTimers();
    await fireEvent(failed, "error");
    await act(async () => jest.advanceTimersByTime(5000));
    jest.useRealTimers();
    expect(screen.getByTestId("map-picture")).not.toBe(failed);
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

  /** Lyra, on an open map where players move their tokens. */
  const walkable = (changes: Partial<PlayerTableView> = {}) =>
    view({
      map: { ...view().map, walls: [] },
      revealedCells: [0, 1, 2].flatMap((column) => [0, 1, 2].map((row) => ({ column, row }))),
      playersMoveTokens: true,
      ...changes,
    });

  /** A tap in the middle of a cell. The frame is 750 dp wide: 75 dp per cell. */
  const tapCell = async (column: number, row: number) => {
    const nativeEvent = { locationX: (column + 0.5) * 75, locationY: (row + 0.5) * 75 };
    const map = screen.getByTestId("map");
    await fireEvent(map, "responderGrant", { nativeEvent });
    await fireEvent(map, "responderRelease", { nativeEvent });
  };

  it("walks one's own token with two taps on the map", async () => {
    const { socket, receive } = fakeSocket();
    await show();
    await receive("connect");
    await receive("table:player-view", walkable());
    await tapCell(1, 1);
    expect(screen.queryByText(/tap a highlighted cell/)).toBeNull();
    await tapCell(0, 0);
    expect(screen.getByText("Lyra: tap a highlighted cell.")).toBeOnTheScreen();
    await tapCell(2, 1);
    expect(socket.emitWithAck).toHaveBeenLastCalledWith("table:move-own-token", {
      campaignId: GAME_ID,
      tokenId: lyra.id,
      position: { column: 2, row: 1 },
    });
    expect(await screen.findByText("Lyra walked to column 3, row 2.")).toBeOnTheScreen();
  });

  it("walks one cell with the buttons, and says why the server refused", async () => {
    const { socket, receive } = fakeSocket();
    await show();
    await receive("connect");
    await receive("table:player-view", walkable());
    await fireEvent.press(screen.getByRole("button", { name: "Move Lyra" }));
    expect(screen.getByRole("button", { name: "Left, one cell" })).toBeDisabled();
    socket.emitWithAck.mockResolvedValueOnce({
      ok: false,
      error: { code: "BLOCKED_BY_WALL", message: "The way is blocked." },
    });
    await fireEvent.press(screen.getByRole("button", { name: "Right, one cell" }));
    expect(await screen.findByText("Lyra did not move: The way is blocked.")).toBeOnTheScreen();
  });

  it("tells whose turn it is, and keeps the player's token still until theirs", async () => {
    const { receive } = fakeSocket();
    await show();
    await receive("connect");
    const combatants = [
      { tokenId: lyra.id, initiative: 10 },
      { tokenId: goblin.id, initiative: 15 },
    ];
    await receive(
      "table:player-view",
      walkable({ combat: { round: 1, currentTokenId: goblin.id, combatants } }),
    );
    await tapCell(0, 0);
    expect(screen.getAllByText("Wait for Lyra's turn to move it.")[0]).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("tab", { name: "Combat" }));
    const order = screen
      .getAllByRole("button", { name: /Initiative/ })
      .map((button) => button.props.accessibilityLabel);
    expect(order).toEqual([
      "1. Goblin Scout. Acting now. Initiative 15. Bloodied",
      "2. Lyra (yours). Initiative 10. 9 / 12 HP. Prone",
    ]);
    await receive(
      "table:player-view",
      walkable({ revision: 4, combat: { round: 1, currentTokenId: lyra.id, combatants } }),
    );
    expect(screen.getByText("Your turn: Lyra.")).toBeOnTheScreen();
  });

  it("rolls the dice at the table and lists everyone's rolls", async () => {
    const { socket, receive } = fakeSocket();
    await show();
    await receive("connect");
    const roll = {
      id: "55555555-5555-4555-8555-555555555555",
      label: "Dice roll",
      expression: "1d20",
      total: 17,
      groups: [
        {
          count: 1,
          sides: 20,
          rolls: [17],
          rerolledFrom: [null],
          kept: [true],
          subtotal: 17,
          span: { start: 0, end: 4 },
        },
      ],
      detail: "1d20 [17] = 17",
      author: { id: LEA.id, name: "Léa" },
      rolledAt: "2026-12-22T19:00:00.000Z",
    };
    await receive("table:player-view", view());
    await fireEvent.press(screen.getByRole("tab", { name: "Dice" }));
    expect(screen.queryByTestId("map")).toBeNull();
    socket.emitWithAck.mockResolvedValueOnce({ ok: true, roll: { ...roll, visibility: "public" } });
    await fireEvent.press(screen.getByRole("button", { name: "Roll 1d20" }));
    expect(socket.emitWithAck).toHaveBeenLastCalledWith("table:player-roll", {
      campaignId: GAME_ID,
      label: "Dice roll",
      expression: "1d20",
    });
    expect(await screen.findByLabelText("Total 17. 1d20 [17] = 17")).toBeOnTheScreen();
    await receive("table:player-view", view({ revision: 4, rolls: [roll] }));
    expect(screen.getByText("Léa: Dice roll")).toBeOnTheScreen();
  });
});
