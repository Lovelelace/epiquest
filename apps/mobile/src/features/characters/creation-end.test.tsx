import { EMPTY_DRAFT_CHOICES } from "@epiquest/schemas";
import { AccountProvider } from "../account";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import { CreationScreen, SheetScreen } from ".";
import { ELARA } from "./test-character";
import { CHARACTER_ID, DRAFT_ID, fakeServer } from "./test-server";

const mockRouter = { push: jest.fn(), dismissTo: jest.fn() };
let mockId = "";
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({ id: mockId }),
  // In the tests, a screen is on top as soon as it is drawn.
  useFocusEffect: (effect: () => void) =>
    jest.requireActual<typeof import("react")>("react").useEffect(effect, [effect]),
}));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async (): Promise<string | null> => "token"),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

const press = (role: "button" | "radio" | "checkbox", name: string) =>
  fireEvent.press(screen.getByRole(role, { name }));

const upToScores = {
  ...EMPTY_DRAFT_CHOICES,
  species: "high-elf",
  class: "wizard",
  background: "acolyte",
  abilityMethod: "standard-array" as const,
  baseAbilityScores: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
};
const complete = {
  ...upToScores,
  chosenSkills: ["arcana" as const, "history" as const],
  equipment: [0],
  cantrips: ["light"],
  spells: ["shield"],
};

beforeEach(() => {
  mockId = DRAFT_ID;
  jest.clearAllMocks();
});
afterEach(() => jest.restoreAllMocks());

describe("Creation: skills, equipment, spells", () => {
  it("keeps every quick tap and stops at the class's limit", async () => {
    const server = fakeServer({ step: "skills", choices: upToScores });
    await render(
      <AccountProvider>
        <CreationScreen />
      </AccountProvider>,
    );
    await screen.findByRole("checkbox", { name: "Arcana" });
    // Already given by the origin: not offered again.
    expect(screen.queryByRole("checkbox", { name: "Insight" })).toBeNull();
    await press("checkbox", "Arcana");
    await press("checkbox", "History");
    expect(screen.getByRole("checkbox", { name: "Investigation" })).toBeDisabled();
    await waitFor(() => expect(server.draft().choices.chosenSkills).toEqual(["arcana", "history"]));
    expect(screen.getByRole("checkbox", { name: "Arcana" })).toBeChecked();
  });

  it("saves one option per equipment choice", async () => {
    const server = fakeServer({ step: "equipment", choices: { ...complete, equipment: [] } });
    await render(
      <AccountProvider>
        <CreationScreen />
      </AccountProvider>,
    );
    await fireEvent.press(await screen.findByRole("radio", { name: "1 × Dagger" }));
    await waitFor(() => expect(server.draft().choices.equipment).toEqual([1]));
  });

  it("asks for the cantrips and the spells", async () => {
    fakeServer({ step: "spells", choices: { ...complete, cantrips: [], spells: [] } });
    await render(
      <AccountProvider>
        <CreationScreen />
      </AccountProvider>,
    );
    await fireEvent.press(await screen.findByRole("checkbox", { name: "Light" }));
    expect(screen.getByText("Choose 1 more 1st-level spell to continue.")).toBeOnTheScreen();
    await press("checkbox", "Sleep");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Next: Summary" })).toBeEnabled(),
    );
  });
});

describe("Creation: summary", () => {
  it("saves the name, creates the character and opens its sheet", async () => {
    const server = fakeServer({ step: "summary", choices: complete }, ELARA);
    await render(
      <AccountProvider>
        <CreationScreen />
      </AccountProvider>,
    );
    const create = await screen.findByRole("button", { name: "Create the character" });
    expect(create).toBeDisabled();
    expect(await screen.findByText("Arcana, History")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Character name"), " Elara ");
    await press("button", "Create the character");
    await waitFor(() =>
      expect(mockRouter.push).toHaveBeenCalledWith({
        pathname: "/characters/[id]",
        params: { id: CHARACTER_ID },
      }),
    );
    expect(server.draft().choices.name).toBe("Elara");
    expect(SecureStore.deleteItemAsync).toHaveBeenCalled();
  });

  it("asks a visitor to sign in before saving the character", async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValueOnce(null);
    fakeServer({ step: "summary", choices: complete });
    await render(
      <AccountProvider>
        <CreationScreen />
      </AccountProvider>,
    );
    await fireEvent.press(await screen.findByRole("button", { name: "Sign in" }));
    expect(mockRouter.push).toHaveBeenCalledWith("/sign-in");
    expect(screen.queryByRole("button", { name: "Create the character" })).toBeNull();
  });

  it("goes back to a step to change it", async () => {
    fakeServer({ step: "summary", choices: complete });
    await render(
      <AccountProvider>
        <CreationScreen />
      </AccountProvider>,
    );
    await fireEvent.press(await screen.findByRole("button", { name: "Change skills" }));
    expect(await screen.findByRole("header", { name: "Step 5 of 8: Skills" })).toBeOnTheScreen();
  });
});

describe("Character sheet", () => {
  it("shows the statistics computed by the server", async () => {
    mockId = CHARACTER_ID;
    fakeServer({}, ELARA);
    await render(<SheetScreen />);
    expect(await screen.findByRole("header", { name: "Elara" })).toBeOnTheScreen();
    expect(screen.getByText("Level 1 · High Elf · Wizard · Acolyte")).toBeOnTheScreen();
    expect(screen.getByText("5 of 8")).toBeOnTheScreen();
    expect(screen.getByLabelText("Armor Class: 12")).toBeOnTheScreen();
    expect(
      screen.getByLabelText("Intelligence: +3. Score 16, save +5 (proficient)"),
    ).toBeOnTheScreen();
    expect(screen.getByText("+1 to hit, 1d6 - 1 Bludgeoning")).toBeOnTheScreen();
  });
});
