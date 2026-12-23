import { EMPTY_DRAFT_CHOICES } from "@epiquest/schemas";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import { setSessionToken } from "../../shared/api";
import { AccountProvider } from "../account";
import { CharactersScreen, CreationScreen } from ".";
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
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

const press = (role: "button" | "radio" | "checkbox", name: string) =>
  fireEvent.press(screen.getByRole(role, { name }));

const wizard = { species: "high-elf", class: "wizard", background: "acolyte" };
const heading = (name: string | RegExp) => screen.findByRole("header", { name });

/** What the phone's secure storage holds. */
function stored({ draft, token }: { draft?: string; token?: string }) {
  jest
    .mocked(SecureStore.getItemAsync)
    .mockImplementation(async (key) => (key.includes("draft") ? draft : token) ?? null);
}
const showTab = () =>
  render(
    <AccountProvider>
      <CharactersScreen />
    </AccountProvider>,
  );

beforeEach(() => {
  setSessionToken(null);
  stored({});
  mockId = DRAFT_ID;
  jest.clearAllMocks();
});
afterEach(() => jest.restoreAllMocks());

describe("Characters tab", () => {
  it("starts a draft, keeps it on the phone and opens it", async () => {
    fakeServer();
    await showTab();
    await press("button", "Create a character");
    await waitFor(() =>
      expect(mockRouter.push).toHaveBeenCalledWith({
        pathname: "/character-draft/[id]",
        params: { id: DRAFT_ID },
      }),
    );
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(expect.any(String), DRAFT_ID);
  });

  it("offers to go on with the draft in progress", async () => {
    stored({ draft: DRAFT_ID });
    fakeServer({ step: "skills", choices: { ...EMPTY_DRAFT_CHOICES, ...wizard } });
    await showTab();
    expect(await screen.findByText("Wizard, step 5 of 8: Skills")).toBeOnTheScreen();
  });

  it("lists the account's characters and opens a sheet", async () => {
    stored({ token: "token" });
    const server = fakeServer();
    server.characters = [
      {
        id: CHARACTER_ID,
        name: "Elara",
        level: 3,
        species: { slug: "high-elf", name: "High Elf" },
        class: { slug: "wizard", name: "Wizard" },
      },
    ];
    await showTab();
    expect(await screen.findByText("High Elf Wizard, level 3")).toBeOnTheScreen();
    await press("button", "Open the sheet of Elara");
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/characters/[id]",
      params: { id: CHARACTER_ID },
    });
  });

  it("keeps a draft that waits for its owner, and forgets one that is gone", async () => {
    stored({ draft: DRAFT_ID });
    const server = fakeServer();
    server.hasDraft = false;
    const { unmount } = await showTab();
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeOnTheScreen();
    await waitFor(() => expect(SecureStore.getItemAsync).toHaveBeenCalledTimes(2));
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
    await unmount();
    stored({ draft: DRAFT_ID, token: "token" });
    await showTab();
    expect(await screen.findByText("You have no character yet.")).toBeOnTheScreen();
    await waitFor(() => expect(SecureStore.deleteItemAsync).toHaveBeenCalled());
  });
});

describe("Creation: origin", () => {
  it("asks for the subspecies before going on", async () => {
    const server = fakeServer();
    await render(<CreationScreen />);
    await heading("Step 1 of 8: Species");
    expect(screen.getByRole("button", { name: "Next: Class" })).toBeDisabled();
    await fireEvent.press(await screen.findByRole("radio", { name: "Elf" }));
    expect(await screen.findByText("Choose a subspecies of Elf to continue.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Next: Class" })).toBeDisabled();

    await press("radio", "High Elf");
    await waitFor(() => expect(screen.getByRole("button", { name: "Next: Class" })).toBeEnabled());
    await press("button", "Next: Class");
    expect(await heading("Step 2 of 8: Class")).toBeOnTheScreen();
    expect(server.draft().choices.species).toBe("high-elf");
    // One explanation per step: the previous one is gone.
    expect(screen.getAllByRole("header", { name: "Why this step matters" })).toHaveLength(1);
  });

  it("describes each class to a new player", async () => {
    fakeServer({ step: "class", choices: { ...EMPTY_DRAFT_CHOICES, species: "human" } });
    await render(<CreationScreen />);
    const fighter = await screen.findByRole("radio", { name: "Fighter" });
    expect(fighter.props.accessibilityHint).toMatch(/Easy to play\.$/);
  });

  it("fills every step from a ready-made character", async () => {
    const server = fakeServer();
    await render(
      <AccountProvider>
        <CreationScreen />
      </AccountProvider>,
    );
    await fireEvent.press(await screen.findByRole("button", { name: "Ready-made characters" }));
    await press("button", "Use the arcane scholar");
    expect(await heading("Step 8 of 8: Summary")).toBeOnTheScreen();
    expect(server.draft().choices).toMatchObject(wizard);
  });

  it("puts back the server's choice when saving fails", async () => {
    const server = fakeServer({ choices: { ...EMPTY_DRAFT_CHOICES, species: "human" } });
    await render(<CreationScreen />);
    await screen.findByRole("radio", { name: "Elf" });
    server.isDown = true;
    await press("radio", "Elf");
    expect(await screen.findByText(/^Saving failed\./)).toBeOnTheScreen();
    await waitFor(() => expect(screen.getByRole("radio", { name: "Human" })).toBeChecked());
  });
});

describe("Creation: ability scores", () => {
  const abilities = (method: "point-buy" | "standard-array") =>
    fakeServer({
      step: "abilities",
      choices: { ...EMPTY_DRAFT_CHOICES, ...wizard, abilityMethod: method },
    });

  it("counts the points, adds the species bonus and refuses to overspend", async () => {
    const server = abilities("point-buy");
    await render(<CreationScreen />);
    await screen.findByText("Points left: 27 of 27.");
    await press("button", "Increase dexterity");
    expect(await screen.findByText(/Final score 11 \(9 \+ 2 from the species\)/)).toBeOnTheScreen();
    await waitFor(() => expect(server.draft().choices.baseAbilityScores?.dex).toBe(9));
    for (const ability of ["strength", "constitution", "wisdom", "charisma"]) {
      for (let i = 0; i < 7; i++) await press("button", `Increase ${ability}`);
    }
    expect(screen.getByText(/^Too many points spent/)).toBeOnTheScreen();
    await waitFor(() => expect(server.draft().choices.baseAbilityScores).toBeNull());
    expect(screen.getByRole("button", { name: "Next: Skills" })).toBeDisabled();
  });

  it("places each value of the standard array once", async () => {
    const server = abilities("standard-array");
    await render(<CreationScreen />);
    await screen.findByText("Values to place: 15, 14, 13, 12, 10, 8.");
    await press("checkbox", "Intelligence: 15");
    expect(screen.queryByRole("checkbox", { name: "Strength: 15" })).toBeNull();
    for (const [ability, value] of [
      ["Dexterity", 14],
      ["Constitution", 13],
      ["Wisdom", 12],
      ["Charisma", 10],
      ["Strength", 8],
    ])
      await press("checkbox", `${ability}: ${value}`);
    expect(screen.getByText("All values are placed.")).toBeOnTheScreen();
    await waitFor(() => expect(server.draft().choices.baseAbilityScores?.int).toBe(15));
  });
});
