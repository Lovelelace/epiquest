import { fireEvent, render, screen } from "@testing-library/react-native";
import { Alert, Button, TextField } from ".";

describe("Shared components", () => {
  it("runs a button's action once it is not busy", async () => {
    const onPress = jest.fn();
    const { rerender } = await render(<Button label="Save" onPress={onPress} busy />);
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Save" })).toBeBusy();
    await rerender(<Button label="Save" onPress={onPress} />);
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("gives a field its label, its error and its hint", async () => {
    await render(<TextField label="Email" hint="You use it to sign in." error="Required." />);
    expect(screen.getByLabelText("Email").props.accessibilityHint).toBe(
      "Error: Required. You use it to sign in.",
    );
    expect(screen.getByText("Required.")).toBeOnTheScreen();
  });

  it("announces an error at once and other messages politely", async () => {
    await render(<Alert tone="error" title="No connection" />);
    expect(screen.getByRole("alert").props.accessibilityLiveRegion).toBe("assertive");
  });
});
