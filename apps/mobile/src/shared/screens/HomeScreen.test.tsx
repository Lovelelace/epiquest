import { render, screen } from "@testing-library/react-native";
import HomeScreen from "./HomeScreen";

describe("Home screen", () => {
  it("exposes the title as a header for screen readers", async () => {
    await render(<HomeScreen />);
    expect(screen.getByRole("header", { name: "EpiQuest" })).toBeOnTheScreen();
  });
});
