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
  fireEvent.change(screen.getByLabelText("Adresse e-mail"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Se connecter" }));
}

describe("Formulaire de connexion", () => {
  it("connecte le compte puis renvoie à l'accueil", async () => {
    const calls = mockFetch((path) =>
      path === "/auth/me"
        ? { status: 401, body: { code: "UNAUTHENTICATED" } }
        : { status: 200, body: TEST_ACCOUNT },
    );
    renderForm();
    await waitFor(() => expect(screen.getByTestId("account").textContent).toBe("signed-out"));
    fill(" MJ@epiquest.fr ", "un mot de passe");
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/"));
    expect(screen.getByTestId("account").textContent).toBe("Morgane");
    expect(calls.at(-1)).toEqual({
      path: "/auth/login",
      method: "POST",
      body: { email: "mj@epiquest.fr", password: "un mot de passe" },
    });
  });

  it("signale les champs vides sans appeler l'API", async () => {
    const calls = mockFetch(() => ({ status: 401 }));
    renderForm();
    fill("", "");
    const email = screen.getByLabelText("Adresse e-mail");
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(/Saisissez une adresse e-mail valide/)).toBeDefined();
    expect(screen.getByText("Saisissez votre mot de passe.")).toBeDefined();
    expect(screen.getByRole("alert").textContent).toContain("Corrigez les champs signalés");
    expect(calls.filter((call) => call.path === "/auth/login")).toHaveLength(0);
  });

  it("affiche le message de l'API quand les identifiants sont faux", async () => {
    mockFetch((path) =>
      path === "/auth/me"
        ? { status: 401 }
        : {
            status: 401,
            body: {
              code: "INVALID_CREDENTIALS",
              message: "Adresse e-mail ou mot de passe incorrect.",
            },
          },
    );
    renderForm();
    fill("mj@epiquest.fr", "faux");
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe(
        "Adresse e-mail ou mot de passe incorrect.",
      ),
    );
    expect(router.push).not.toHaveBeenCalled();
    expect(
      (screen.getByRole("button", { name: "Se connecter" }) as HTMLButtonElement).disabled,
    ).toBe(false);
  });

  it("peut afficher le mot de passe en clair", () => {
    mockFetch(() => ({ status: 401 }));
    renderForm();
    const password = screen.getByLabelText("Mot de passe");
    expect(password.getAttribute("type")).toBe("password");
    fireEvent.click(screen.getByLabelText("Afficher le mot de passe"));
    expect(password.getAttribute("type")).toBe("text");
  });

  it("ne présente aucune violation d'accessibilité détectable automatiquement", async () => {
    mockFetch(() => ({ status: 401 }));
    const { container } = renderForm();
    fill("", "");
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
