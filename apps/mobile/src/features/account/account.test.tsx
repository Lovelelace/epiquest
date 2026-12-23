import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import type { ReactElement } from "react";
import { setSessionToken } from "../../shared/api";
import { AccountProvider, AccountScreen, SignInScreen, SignUpScreen } from ".";

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
};
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

const lea = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "lea@example.com",
  displayName: "Léa",
};
const storedToken = jest.mocked(SecureStore.getItemAsync);
let fetch: jest.SpyInstance;

const respond = (body: unknown, status = 200) =>
  fetch.mockResolvedValueOnce(
    status === 204 ? new Response(null, { status }) : Response.json(body, { status }),
  );

/** URL, headers and body of the last call. */
function lastCall() {
  const [url, init] = fetch.mock.lastCall as [string, RequestInit];
  return { url, headers: init.headers, body: init.body ? JSON.parse(String(init.body)) : null };
}

const show = (ui: ReactElement) => render(<AccountProvider>{ui}</AccountProvider>);
const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));

beforeEach(() => {
  jest.clearAllMocks();
  setSessionToken(null);
  storedToken.mockResolvedValue(null);
  fetch = jest.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("offline"));
});
afterEach(() => fetch.mockRestore());

describe("Session kept on the phone", () => {
  it("finds the account again with the stored token", async () => {
    storedToken.mockResolvedValue("stored-token");
    respond(lea);
    await show(<AccountScreen />);
    expect(await screen.findByRole("header", { name: "Léa" })).toBeOnTheScreen();
    expect(lastCall().headers).toMatchObject({ Authorization: "Bearer stored-token" });
  });

  it("forgets a session the server refuses", async () => {
    storedToken.mockResolvedValue("old-token");
    respond({ code: "UNAUTHENTICATED", message: "Sign in." }, 401);
    await show(<AccountScreen />);
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeOnTheScreen();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalled();
  });

  it("keeps the session while the server is unreachable, then tries again", async () => {
    storedToken.mockResolvedValue("stored-token");
    await show(<AccountScreen />);
    expect(await screen.findByText("Server unreachable")).toBeOnTheScreen();
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
    respond(lea);
    await press("Try again");
    expect(await screen.findByRole("header", { name: "Léa" })).toBeOnTheScreen();
  });

  it("signs out even when the phone's storage fails", async () => {
    storedToken.mockResolvedValue("stored-token");
    respond(lea);
    await show(<AccountScreen />);
    await screen.findByRole("header", { name: "Léa" });
    jest.mocked(SecureStore.deleteItemAsync).mockRejectedValueOnce(new Error("keystore"));
    respond(null, 204);
    await press("Sign out");
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeOnTheScreen();
  });

  it("signs out on the server and on the phone", async () => {
    storedToken.mockResolvedValue("stored-token");
    respond(lea);
    await show(<AccountScreen />);
    await screen.findByRole("header", { name: "Léa" });
    respond(null, 204);
    await press("Sign out");
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeOnTheScreen();
    expect(lastCall().url).toMatch(/\/auth\/logout$/);
    expect(SecureStore.deleteItemAsync).toHaveBeenCalled();
  });
});

describe("Sign in", () => {
  it("stores the token and goes back to where the player was", async () => {
    await show(<SignInScreen />);
    await fireEvent.changeText(screen.getByLabelText("Email address"), " Lea@example.com ");
    await fireEvent.changeText(screen.getByLabelText("Password"), "correct horse battery");
    respond({ token: "new-token", account: lea });
    await press("Sign in");
    await act(async () => undefined);
    expect(lastCall()).toMatchObject({
      url: expect.stringMatching(/\/auth\/app\/login$/),
      body: { email: "lea@example.com", password: "correct horse battery" },
    });
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith("epiquest_session", "new-token");
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it("points at the fields in error without calling the server", async () => {
    await show(<SignInScreen />);
    await press("Sign in");
    expect(screen.getByText("Enter your password.")).toBeOnTheScreen();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("shows the server's refusal and lets the player try again", async () => {
    await show(<SignInScreen />);
    await fireEvent.changeText(screen.getByLabelText("Email address"), "lea@example.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "wrong");
    respond({ code: "INVALID_CREDENTIALS", message: "Wrong email or password." }, 401);
    await press("Sign in");
    expect(await screen.findByText("Wrong email or password.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });
});

describe("Sign up", () => {
  it("marks an address that already has an account", async () => {
    await show(<SignUpScreen />);
    await fireEvent.changeText(screen.getByLabelText("Email address"), "lea@example.com");
    await fireEvent.changeText(screen.getByLabelText("Display name"), "Léa");
    await fireEvent.changeText(screen.getByLabelText("Password"), "correct horse battery");
    respond({ code: "EMAIL_TAKEN", message: "This address is already used." }, 409);
    await press("Create my account");
    expect(await screen.findByRole("alert")).toBeOnTheScreen();
    expect(screen.getByLabelText("Email address").props.accessibilityHint).toMatch(
      /^Error: This address is already used\./,
    );
  });
});
