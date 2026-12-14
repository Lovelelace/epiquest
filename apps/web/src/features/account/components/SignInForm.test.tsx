import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountProvider, useAccount } from "../AccountProvider";
import { mockFetch, TEST_ACCOUNT } from "../test-fetch";
import { SignInForm } from "./SignInForm";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  router.push.mockReset();
});

function CurrentAccount() {
  const { state } = useAccount();
  return (
    <p data-testid="account">
      {state.status === "signed-in" ? state.account.displayName : state.status}
    </p>
  );
}

function renderForm() {
  return render(
    <AccountProvider>
      <CurrentAccount />
      <SignInForm />
    </AccountProvider>,
  );
}

function fill(email: string, password: string) {
  fireEvent.change(screen.getByLabelText("Email address"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("Sign-in form", () => {
  it("signs the account in, then goes back to the home page", async () => {
    const calls = mockFetch((path) =>
      path === "/auth/me"
        ? { status: 401, body: { code: "UNAUTHENTICATED" } }
        : { status: 200, body: TEST_ACCOUNT },
    );
    renderForm();
    await waitFor(() => expect(screen.getByTestId("account").textContent).toBe("signed-out"));
    fill(" MJ@epiquest.fr ", "a long passphrase");
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/"));
    expect(screen.getByTestId("account").textContent).toBe("Morgane");
    expect(calls.at(-1)).toEqual({
      path: "/auth/login",
      method: "POST",
      body: { email: "mj@epiquest.fr", password: "a long passphrase" },
    });
  });

  it("flags empty fields without calling the API", async () => {
    const calls = mockFetch(() => ({ status: 401 }));
    renderForm();
    fill("", "");
    const email = screen.getByLabelText("Email address");
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(/Enter a valid email address/)).toBeDefined();
    expect(screen.getByText("Enter your password.")).toBeDefined();
    expect(screen.getByRole("alert").textContent).toContain("Fix the highlighted fields");
    expect(calls.filter((call) => call.path === "/auth/login")).toHaveLength(0);
  });

  it("shows the API message when the credentials are wrong", async () => {
    mockFetch((path) =>
      path === "/auth/me"
        ? { status: 401 }
        : {
            status: 401,
            body: {
              code: "INVALID_CREDENTIALS",
              message: "Incorrect email address or password.",
            },
          },
    );
    renderForm();
    fill("mj@epiquest.fr", "wrong");
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe("Incorrect email address or password."),
    );
    expect(router.push).not.toHaveBeenCalled();
    expect((screen.getByRole("button", { name: "Sign in" }) as HTMLButtonElement).disabled).toBe(
      false,
    );
  });

  it("can show the password in plain text", () => {
    mockFetch(() => ({ status: 401 }));
    renderForm();
    const password = screen.getByLabelText("Password");
    expect(password.getAttribute("type")).toBe("password");
    fireEvent.click(screen.getByLabelText("Show password"));
    expect(password.getAttribute("type")).toBe("text");
  });

  it("has no automatically detectable accessibility violations", async () => {
    mockFetch(() => ({ status: 401 }));
    const { container } = renderForm();
    fill("", "");
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
