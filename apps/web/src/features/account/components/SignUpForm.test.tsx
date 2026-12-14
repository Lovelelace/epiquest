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
  fireEvent.change(screen.getByLabelText("Adresse e-mail"), { target: { value: email } });
  fireEvent.change(screen.getByLabelText("Nom affiché"), { target: { value: displayName } });
  fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: password } });
  fireEvent.click(screen.getByRole("button", { name: "Créer mon compte" }));
}

describe("Formulaire d'inscription", () => {
  it("crée le compte puis renvoie à l'accueil", async () => {
    const calls = mockFetch((path) =>
      path === "/auth/me" ? { status: 401 } : { status: 201, body: TEST_ACCOUNT },
    );
    renderForm();
    fill("mj@epiquest.fr", "Morgane", "une phrase de passe");
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/"));
    expect(calls.at(-1)?.body).toEqual({
      email: "mj@epiquest.fr",
      displayName: "Morgane",
      password: "une phrase de passe",
    });
  });

  it("explique les règles en français, champ par champ", () => {
    const calls = mockFetch(() => ({ status: 401 }));
    renderForm();
    fill("pas-une-adresse", "  ", "court");
    expect(screen.getByText(/Saisissez une adresse e-mail valide/)).toBeDefined();
    expect(screen.getByText("Saisissez le nom affiché à la table.")).toBeDefined();
    expect(screen.getByText("Le mot de passe fait au moins 10 caractères.")).toBeDefined();
    // L'aide et l'erreur sont lues avec le champ.
    const describedBy =
      screen.getByLabelText("Mot de passe").getAttribute("aria-describedby") ?? "";
    expect(describedBy.split(" ")).toHaveLength(2);
    expect(calls.filter((call) => call.path === "/auth/register")).toHaveLength(0);
  });

  it("signale une adresse déjà utilisée sur le champ e-mail", async () => {
    mockFetch((path) =>
      path === "/auth/me"
        ? { status: 401 }
        : {
            status: 409,
            body: {
              code: "EMAIL_TAKEN",
              message: "Un compte existe déjà avec cette adresse e-mail.",
            },
          },
    );
    renderForm();
    fill("mj@epiquest.fr", "Morgane", "une phrase de passe");
    await waitFor(() =>
      expect(screen.getByText("Un compte existe déjà avec cette adresse e-mail.")).toBeDefined(),
    );
    expect(
      screen.getByLabelText("Adresse e-mail", { selector: "input" }).getAttribute("aria-invalid"),
    ).toBe("true");
    expect(router.push).not.toHaveBeenCalled();
  });

  it("ne présente aucune violation d'accessibilité détectable automatiquement", async () => {
    mockFetch(() => ({ status: 401 }));
    const { container } = renderForm();
    fill("", "", "");
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
