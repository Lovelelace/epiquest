import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  ButtonLink,
  Card,
  CheckboxField,
  ConfirmDialog,
  Dialog,
  PageHeader,
  SectionTitle,
  SelectField,
  TavernPage,
  TextAreaField,
  TextField,
} from "./index";

afterEach(cleanup);

async function expectAccessible(container: HTMLElement) {
  const results = await axe.run(container);
  expect(results.violations).toEqual([]);
}

describe("Button and ButtonLink", () => {
  it("is a plain button by default, never an accidental submit", () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole("button", { name: "Save" }).getAttribute("type")).toBe("button");
  });

  it("calls its handler, and not when disabled", () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Go</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    rerender(
      <Button onClick={onClick} disabled>
        Go
      </Button>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("gives each variant its own look, and links keep their address", async () => {
    const { container } = render(
      <div>
        <Button variant="primary">A</Button>
        <Button variant="danger">B</Button>
        <ButtonLink href="/games" variant="secondary" size="sm">
          Games
        </ButtonLink>
      </div>,
    );
    const [primary, danger] = screen.getAllByRole("button");
    expect(primary!.className).not.toBe(danger!.className);
    expect(screen.getByRole("link", { name: "Games" }).getAttribute("href")).toBe("/games");
    await expectAccessible(container);
  });
});

describe("Card, Badge and Avatar", () => {
  it("renders its content; the avatar is hidden from screen readers", async () => {
    const { container } = render(
      <Card tone="highlight">
        <Badge tone="gm">GM</Badge>
        <Avatar name="léa" />
        <p>Léa</p>
      </Card>,
    );
    expect(screen.getByText("GM")).toBeTruthy();
    const avatar = container.querySelector("[aria-hidden='true']");
    expect(avatar?.textContent).toBe("L");
    await expectAccessible(container);
  });
});

describe("Fields", () => {
  it("links each control to its label, hint and error", async () => {
    const { container } = render(
      <form>
        <TextField label="Name" hint="80 characters at most." error="Give the game a name." />
        <TextAreaField label="Description" />
        <SelectField label="Players" hint="From 1 to 8.">
          <option>1</option>
        </SelectField>
        <CheckboxField label="Players move their token" hint="Saved now." />
      </form>,
    );
    const name = screen.getByLabelText("Name");
    expect(name.getAttribute("aria-invalid")).toBe("true");
    const described = (name.getAttribute("aria-describedby") ?? "")
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent);
    expect(described).toEqual(["80 characters at most.", "Give the game a name."]);
    expect(screen.getByLabelText("Description").tagName).toBe("TEXTAREA");
    expect(screen.getByLabelText("Players").tagName).toBe("SELECT");
    expect(screen.getByLabelText("Players move their token").getAttribute("type")).toBe("checkbox");
    await expectAccessible(container);
  });
});

describe("Alert", () => {
  it("announces an error at once and other messages politely", () => {
    render(
      <>
        <Alert tone="error" title="Failed." />
        <Alert title="Full." />
      </>,
    );
    expect(screen.getByRole("alert").textContent).toBe("Failed.");
    expect(screen.getByRole("status").textContent).toBe("Full.");
  });
});

describe("ConfirmDialog", () => {
  function renderDialog(props: Partial<Parameters<typeof ConfirmDialog>[0]> = {}) {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const view = render(
      <ConfirmDialog
        open
        title="Delete this game?"
        confirmLabel="Delete the game"
        onConfirm={onConfirm}
        onCancel={onCancel}
        {...props}
      >
        This cannot be undone.
      </ConfirmDialog>,
    );
    return { ...view, onConfirm, onCancel };
  }

  it("opens with its title, starts on Cancel, and confirms", async () => {
    const { container, onConfirm } = renderDialog();
    const dialog = screen.getByRole("dialog", { name: "Delete this game?" });
    expect(dialog.getAttribute("aria-describedby")).toBeTruthy();
    expect(document.activeElement?.textContent).toBe("Cancel");
    fireEvent.click(screen.getByRole("button", { name: "Delete the game" }));
    expect(onConfirm).toHaveBeenCalled();
    await expectAccessible(container);
  });

  it("cancels with the button or Escape", () => {
    const { onCancel } = renderDialog();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it("shows a failure and blocks the buttons while busy", () => {
    renderDialog({ isBusy: true, error: "Could not delete." });
    expect(screen.getByRole("alert").textContent).toBe("Could not delete.");
    expect((screen.getByRole("button", { name: "Cancel" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });
});

describe("Dialog", () => {
  it("opens with its title, focuses its first field and closes with Escape", async () => {
    const onClose = vi.fn();
    const { container } = render(
      <Dialog open title="New token" onClose={onClose}>
        <TextField label="Name" />
      </Dialog>,
    );
    expect(screen.getByRole("dialog", { name: "New token" })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText("Name"));
    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(onClose).toHaveBeenCalled();
    await expectAccessible(container);
  });

  it("keeps its content out of the page while closed", () => {
    render(
      <Dialog open={false} title="New token" onClose={() => undefined}>
        <TextField label="Name" />
      </Dialog>,
    );
    expect(screen.queryByLabelText("Name")).toBeNull();
  });
});

describe("TavernPage and PageHeader", () => {
  it("gives the page its landmark and title block", async () => {
    const { container } = render(
      <TavernPage>
        <PageHeader
          back={{ href: "/games", label: "My games" }}
          eyebrow="Your adventures"
          title="Games"
        >
          Your campaigns.
        </PageHeader>
        <SectionTitle>My games</SectionTitle>
      </TavernPage>,
    );
    expect(screen.getByRole("main")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "Games" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "My games" }).getAttribute("href")).toBe("/games");
    await expectAccessible(container);
  });
});
