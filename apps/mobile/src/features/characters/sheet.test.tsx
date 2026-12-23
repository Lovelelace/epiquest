import type {
  Character,
  CharacterAction,
  CharacterRoll,
  CharacterRollRequest,
  LevelUpOptions,
} from "@epiquest/schemas";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Alert, type AlertButton } from "react-native";
import { LevelUpScreen, SheetScreen } from ".";
import { ELARA } from "./test-character";
import { CHARACTER_ID } from "./test-server";

const mockRouter = { push: jest.fn(), back: jest.fn() };
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({ id: "33333333-3333-4333-8333-333333333333" }),
  useFocusEffect: (effect: () => void) =>
    jest.requireActual<typeof import("react")>("react").useEffect(effect, [effect]),
}));

const arcana: CharacterRoll = {
  id: "55555555-5555-4555-8555-555555555555",
  label: "Arcana",
  expression: "2d20kh1 + 5",
  groups: [],
  detail: "2d20kh1 [(4), 11] + 5 = 16",
  total: 16,
  visibility: "public",
  rolledAt: "2026-12-22T11:00:00.000Z",
};

const nextLevel: LevelUpOptions = {
  nextLevel: 2,
  hitDie: 6,
  averageHitPoints: 4,
  features: [{ slug: "arcane-tradition", name: "Arcane Tradition" }],
  subclassOptions: [{ slug: "evocation", name: "Evocation" }],
  abilityScoreImprovement: false,
  expertiseCount: 0,
  newCantrips: 0,
  maxSpells: 2,
  spellList: [
    { slug: "light", name: "Light", level: 0 },
    { slug: "shield", name: "Shield", level: 1 },
    { slug: "sleep", name: "Sleep", level: 1 },
  ],
};

const refusal = (code: string, message: string, details?: unknown) =>
  Response.json({ code, message, details }, { status: 422 });

/** Stands in for the server: `state` is what it answers to the next action. */
function fakeServer(character: Character = ELARA) {
  const server = {
    character,
    next: null as Partial<Character["state"]> | Response | null,
    levelUp: null as Response | null,
    actions: [] as CharacterAction[],
    rolls: [] as CharacterRollRequest[],
    levelUps: [] as unknown[],
  };
  jest.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    const path = String(url).replace(/^https?:\/\/[^/]+/, "");
    const body: unknown = init?.body ? JSON.parse(String(init.body)) : null;
    const isPost = init?.method === "POST";
    if (path.startsWith("/srd/items"))
      return Response.json({
        items: [
          {
            id: "66666666-6666-4666-8666-666666666666",
            slug: "rope",
            name: "Rope",
            kind: "equipment",
            category: "adventuring-gear",
            rarity: null,
          },
        ],
        page: 1,
        pageSize: 10,
        total: 1,
      });
    if (path.endsWith("/history"))
      return Response.json([
        {
          id: "77777777-7777-4777-8777-777777777777",
          type: "damage",
          summary: "Took 3 damage.",
          at: "2026-12-22T11:00:00.000Z",
        },
      ]);
    if (path.endsWith("/rolls")) {
      if (!isPost) return Response.json([]);
      server.rolls.push(body as CharacterRollRequest);
      return Response.json(arcana, { status: 201 });
    }
    if (path.endsWith("/level-up")) {
      if (!isPost) return Response.json(nextLevel);
      server.levelUps.push(body);
      if (server.levelUp) return server.levelUp;
      const statistics = { ...server.character.statistics, hitPointMaximum: 14 };
      return Response.json({ ...server.character, level: 2, statistics });
    }
    if (path.endsWith("/actions")) {
      server.actions.push(body as CharacterAction);
      if (server.next instanceof Response) return server.next;
      server.character = {
        ...server.character,
        state: { ...server.character.state, ...server.next },
        updatedAt: new Date(Date.parse(server.character.updatedAt) + 1000).toISOString(),
      };
    }
    return Response.json(server.character);
  });
  return server;
}

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
const open = (name: string) => fireEvent.press(screen.getByRole("tab", { name }));
const show = async () => {
  await render(<SheetScreen />);
  await screen.findByRole("header", { name: "Elara" });
};

/** Answers the phone's confirmation dialog with one of its buttons. */
const answerDialog = (label: string) =>
  jest.spyOn(Alert, "alert").mockImplementation((_title, _message, buttons) => {
    (buttons as AlertButton[]).find((button) => button.text === label)?.onPress?.();
  });

beforeEach(() => jest.clearAllMocks());
afterEach(() => jest.restoreAllMocks());

describe("Character sheet", () => {
  it("shows who it is and the figures of a fight above every tab", async () => {
    fakeServer();
    await show();
    expect(screen.getByText("Level 1 · High Elf · Wizard · Acolyte")).toBeOnTheScreen();
    expect(screen.getByText("HP 5 of 8 · AC 12 · Speed 30 ft")).toBeOnTheScreen();
    await open("Gear");
    expect(screen.getByText("HP 5 of 8 · AC 12 · Speed 30 ft")).toBeOnTheScreen();
  });

  it("takes damage once, and refuses what is not a number", async () => {
    const server = fakeServer();
    await show();
    await press("Damage");
    expect(screen.getByText("Write a number from 1 to 1000.")).toBeOnTheScreen();
    expect(server.actions).toEqual([]);
    server.next = { currentHitPoints: 2 };
    await fireEvent.changeText(screen.getByLabelText("Amount"), "3");
    await press("Damage");
    expect(await screen.findByText("3 damage taken.")).toBeOnTheScreen();
    expect(server.actions).toEqual([{ type: "damage", amount: 3 }]);
    expect(screen.getByText("HP 2 of 8 · AC 12 · Speed 30 ft")).toBeOnTheScreen();
    expect(screen.getByLabelText("Amount").props.value).toBe("");
  });

  it("asks before a rest", async () => {
    const server = fakeServer();
    await show();
    answerDialog("Cancel");
    await press("Long rest");
    expect(server.actions).toEqual([]);
    answerDialog("Rest");
    server.next = { currentHitPoints: 8 };
    await press("Short rest");
    expect(await screen.findByText("Short rest finished.")).toBeOnTheScreen();
    expect(server.actions).toEqual([{ type: "short-rest", hitDice: 1 }]);
  });

  it("rolls a skill with advantage, for one roll only", async () => {
    const server = fakeServer();
    await show();
    await open("Rolls");
    await fireEvent.press(screen.getByRole("radio", { name: "Advantage" }));
    await press("Roll Arcana (proficient), +5");
    expect(await screen.findByText("Arcana: 16 (2d20kh1 [(4), 11] + 5 = 16).")).toBeOnTheScreen();
    expect(server.rolls).toEqual([
      { kind: "skill", key: "arcana", visibility: "public", mode: "advantage" },
    ]);
    expect(screen.getByRole("radio", { name: "Normal" })).toBeChecked();
    await press("Recent rolls");
    expect(screen.getByText(/Arcana: 16 .* \(Public\)$/)).toBeOnTheScreen();
  });

  it("uses the spell slots, and only gives back used ones", async () => {
    const server = fakeServer();
    await show();
    await open("Spells");
    expect(screen.getByText("Level 1: 2 of 2 left")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Get a slot back: Level 1" })).toBeDisabled();
    server.next = { spellSlotsUsed: [2] };
    await press("Use a slot: Level 1");
    expect(await screen.findByText("Level 1: 0 of 2 left")).toBeOnTheScreen();
    expect(server.actions).toEqual([{ type: "spell-slot", slot: 1, change: "spend" }]);
    expect(screen.getByRole("button", { name: "Use a slot: Level 1" })).toBeDisabled();
  });

  it("hides the spells of a character who casts none", async () => {
    fakeServer({ ...ELARA, statistics: { ...ELARA.statistics, spellcasting: null } });
    await show();
    expect(screen.queryByRole("tab", { name: "Spells" })).toBeNull();
  });

  it("changes the inventory, and says why money cannot be spent", async () => {
    const server = fakeServer();
    await show();
    await open("Gear");
    await fireEvent.press(screen.getByRole("checkbox", { name: "Quarterstaff × 1" }));
    expect(await screen.findByText("Quarterstaff stowed.")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Item name"), "rope");
    await press("Search");
    expect(await screen.findByText("1 item found.")).toBeOnTheScreen();
    await press("Add Rope");
    expect(await screen.findByText("Rope added.")).toBeOnTheScreen();
    server.next = refusal("INSUFFICIENT_FUNDS", "The purse does not contain enough money.");
    await fireEvent.press(screen.getByRole("radio", { name: "silver pieces (sp)" }));
    await fireEvent.changeText(screen.getByLabelText("Amount"), "900");
    await press("Spend");
    expect(await screen.findByText("The purse does not contain enough money.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Amount").props.value).toBe("900");
    expect(server.actions).toEqual([
      { type: "equip-item", slug: "quarterstaff", isEquipped: false },
      { type: "add-item", slug: "rope", quantity: 1 },
      { type: "money", delta: { sp: -900 } },
    ]);
  });

  it("keeps the notes being written while another tab is used, then saves them", async () => {
    const server = fakeServer();
    await show();
    await open("More");
    expect(screen.getByRole("button", { name: "Save the notes" })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText("Notes"), "Owes 3 gp.");
    await open("Play");
    await open("More");
    expect(screen.getByText("Not saved yet.")).toBeOnTheScreen();
    server.next = { notes: "Owes 3 gp." };
    await press("Save the notes");
    expect(await screen.findByText("Notes saved.")).toBeOnTheScreen();
    expect(screen.queryByText("Not saved yet.")).toBeNull();
    await press("History");
    expect(await screen.findByText("Took 3 damage.")).toBeOnTheScreen();
  });
});

describe("Level up", () => {
  it("sends the choices, then says what was gained", async () => {
    const server = fakeServer();
    await show();
    await open("More");
    await press("Go to level 2");
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/level-up/[id]",
      params: { id: CHARACTER_ID },
    });
    await screen.rerender(<LevelUpScreen />);
    expect(await screen.findByRole("header", { name: "Elara, level 2" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("radio", { name: "Roll 1d6" }));
    await fireEvent.press(screen.getByRole("radio", { name: "Evocation" }));
    await fireEvent.press(screen.getByRole("checkbox", { name: "Sleep" }));
    await press("Advance to level 2");
    expect(await screen.findByText("Elara reaches level 2!")).toBeOnTheScreen();
    expect(screen.getByText("+6 hit points: 14 in total.")).toBeOnTheScreen();
    expect(server.levelUps).toEqual([
      {
        hitPointMethod: "roll",
        subclass: "evocation",
        abilityScoreImprovement: [],
        expertise: [],
        cantrips: [],
        spells: ["shield", "sleep"],
      },
    ]);
    await press("Back to the sheet");
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it("says which rules are not met", async () => {
    const server = fakeServer();
    server.levelUp = refusal("RULES_NOT_MET", "The choices do not follow the rules.", [
      { message: "Choose a subclass." },
    ]);
    await render(<LevelUpScreen />);
    await screen.findByRole("header", { name: "Elara, level 2" });
    await press("Advance to level 2");
    expect(
      await screen.findByText("The choices do not follow the rules. Choose a subclass."),
    ).toBeOnTheScreen();
  });

  it("stops at the highest level", async () => {
    fakeServer({ ...ELARA, level: 5 });
    await render(<LevelUpScreen />);
    await act(async () => undefined);
    expect(await screen.findByText(/^Level 5 is the highest/)).toBeOnTheScreen();
  });
});
