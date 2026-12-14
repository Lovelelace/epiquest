import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountProvider } from "../AccountProvider";
import { mockFetch, TEST_ACCOUNT } from "../test-fetch";
import { SignUpForm } from "./SignUpForm";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  router.push.mockReset();
});

function renderForm() {
  return render(
    <AccountProvider>
      <SignUpForm />
    </AccountProvider>,
  );
}

function fill(email: string, displayName: string, password: string) {
  fireEvent.change(screen.getByLabelText("Email address"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Display name"), { target: { value: displayName } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Create my account" }));
}

describe("Sign-up form", () => {
  it("creates the account, then goes back to the home page", async () => {
    const calls = mockFetch((path) =>
      path === "/auth/me" ? { status: 401 } : { status: 201, body: TEST_ACCOUNT },
    );
    renderForm();
    fill("mj@epiquest.fr", "Morgane", "a long passphrase");
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/"));
    expect(calls.at(-1)?.body).toEqual({
      email: "mj@epiquest.fr",
      displayName: "Morgane",
      password: "a long passphrase",
    });
  });

  it("explains the rules field by field", () => {
    const calls = mockFetch(() => ({ status: 401 }));
    renderForm();
    fill("not-an-address", "  ", "short");
    expect(screen.getByText(/Enter a valid email address/)).toBeDefined();
    expect(screen.getByText("Enter the display name shown at the table.")).toBeDefined();
    expect(screen.getByText("The password must be at least 10 characters long.")).toBeDefined();
    // The hint and the error are read with the field.
    const describedBy = screen.getByLabelText("Password").getAttribute("aria-describedby") ?? "";
    expect(describedBy.split(" ")).toHaveLength(2);
    expect(calls.filter((call) => call.path === "/auth/register")).toHaveLength(0);
  });

  it("flags an address already in use on the email field", async () => {
    mockFetch((path) =>
      path === "/auth/me"
        ? { status: 401 }
        : {
            status: 409,
            body: {
              code: "EMAIL_TAKEN",
              message: "An account already exists with this email address.",
            },
          },
    );
    renderForm();
    fill("mj@epiquest.fr", "Morgane", "a long passphrase");
    await waitFor(() =>
      expect(screen.getByText("An account already exists with this email address.")).toBeDefined(),
    );
    expect(
      screen.getByLabelText("Email address", { selector: "input" }).getAttribute("aria-invalid"),
    ).toBe("true");
    expect(router.push).not.toHaveBeenCalled();
  });

  it("has no automatically detectable accessibility violations", async () => {
    mockFetch(() => ({ status: 401 }));
    const { container } = renderForm();
    fill("", "", "");
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
