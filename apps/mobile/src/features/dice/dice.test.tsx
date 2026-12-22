import type { DiceRoll } from "@epiquest/schemas";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { DiceHistoryScreen, DiceScreen } from ".";

const mockRouter = { push: jest.fn(), dismissTo: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));

const span = { start: 0, end: 1 };
const attack: DiceRoll = {
  id: "11111111-1111-4111-8111-111111111111",
  expression: "2d20kh1 + 3",
  label: null,
  total: 20,
  groups: [
    {
      count: 2,
      sides: 20,
      rolls: [17, 2],
      rerolledFrom: [null, null],
      kept: [true, false],
      subtotal: 17,
      span,
    },
  ],
  detail: "2d20kh1 [17, (2)] + 3 = 20",
  rolledAt: "2026-12-22T15:00:00.000Z",
};
const reroll = {
  ...attack,
  id: "22222222-2222-4222-8222-222222222222",
  expression: "2d6ro2",
  detail: "2d6ro2 [3, 5] = 8",
  total: 8,
};

let fetch: jest.SpyInstance;
const respond = (body: unknown, status = 200) =>
  fetch.mockResolvedValueOnce(Response.json(body, { status }));
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  // The throw has its own tests (DiceTray.test.tsx).
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
  fetch = jest.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("offline"));
});
afterEach(() => fetch.mockRestore());

describe("Dice screen", () => {
  it("sends the dice chosen and announces the server's result", async () => {
    await render(<DiceScreen />);
    await fireEvent.press(screen.getByRole("radio", { name: "Advantage" }));
    for (let i = 0; i < 3; i++) await press("Increase the bonus");
    respond(attack);
    await press("Roll 2d20kh1 + 3");
    expect(JSON.parse(fetch.mock.lastCall[1].body)).toEqual({ expression: "2d20kh1 + 3" });
    expect(await screen.findByLabelText(`Total 20. ${attack.detail}`)).toBeOnTheScreen();
  });

  it("offers advantage with exactly one d20 only", async () => {
    await render(<DiceScreen />);
    expect(screen.getByRole("radio", { name: "Advantage" })).toBeEnabled();
    await press("Add a d20");
    expect(screen.getByRole("radio", { name: "Advantage" })).toBeDisabled();
  });

  it("does not roll an empty tray", async () => {
    await render(<DiceScreen />);
    await press("Clear the tray");
    expect(screen.getByRole("button", { name: "Choose dice" })).toBeDisabled();
  });

  it("says why a roll failed and lets the player try again", async () => {
    await render(<DiceScreen />);
    await press("Roll 1d20");
    expect(await screen.findByRole("alert")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Roll 1d20" })).toBeEnabled();
  });

  it("gives the chance to reach a value", async () => {
    await render(<DiceScreen />);
    await fireEvent.changeText(screen.getByLabelText("Reach at least"), "15");
    expect(screen.getByText("30% chance to reach 15 with 1d20")).toBeOnTheScreen();
  });

  it("rebuilds the roll picked in the history", async () => {
    mockParams = { again: attack.id, expression: attack.expression };
    await render(<DiceScreen />);
    expect(screen.getByRole("button", { name: "Roll 2d20kh1 + 3" })).toBeOnTheScreen();
  });
});

describe("Roll history", () => {
  it("lists the rolls page by page and gives one back to the dice", async () => {
    respond({ rolls: [attack], nextCursor: attack.id });
    await render(<DiceHistoryScreen />);
    respond({ rolls: [reroll], nextCursor: null });
    await fireEvent.press(await screen.findByRole("button", { name: "Show more" }));
    expect(await screen.findByText(reroll.detail)).toBeOnTheScreen();
    expect(fetch.mock.lastCall[0]).toContain(`before=${attack.id}`);
    // The palette cannot rebuild a roll with rerolls.
    expect(screen.getAllByRole("button")).toHaveLength(1);
    await press(/^Use these dice/);
    expect(mockRouter.dismissTo).toHaveBeenCalledWith({
      pathname: "/dice",
      params: { again: expect.any(String), expression: attack.expression },
    });
  });

  it("offers to try again when the server does not answer", async () => {
    await render(<DiceHistoryScreen />);
    respond({ rolls: [attack], nextCursor: null });
    await fireEvent.press(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText(attack.detail)).toBeOnTheScreen();
  });
});
