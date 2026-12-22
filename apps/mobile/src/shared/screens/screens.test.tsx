import { fireEvent, render, screen } from "@testing-library/react-native";
import { API_URL } from "../api";
import AboutScreen from "./AboutScreen";
import HomeScreen from "./HomeScreen";

const mockRouter = { push: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

afterEach(() => jest.restoreAllMocks());

describe("Home screen", () => {
  it("exposes the title as a header and says the server answers", async () => {
    jest.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ status: "ok" }));
    await render(<HomeScreen />);
    expect(screen.getByRole("header", { name: "EpiQuest" })).toBeOnTheScreen();
    expect(await screen.findByText("Connected to the server")).toBeOnTheScreen();
  });

  it("shows the address it tried and tries again", async () => {
    const fetch = jest.spyOn(globalThis, "fetch").mockRejectedValueOnce(new TypeError("offline"));
    await render(<HomeScreen />);
    expect(await screen.findByText(new RegExp(API_URL))).toBeOnTheScreen();
    fetch.mockResolvedValueOnce(Response.json({ status: "ok" }));
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Connected to the server")).toBeOnTheScreen();
  });
});

describe("About screen", () => {
  it("credits the SRD and its license", async () => {
    await render(<AboutScreen />);
    expect(screen.getByText(/Creative Commons Attribution 4.0/)).toBeOnTheScreen();
  });
});
