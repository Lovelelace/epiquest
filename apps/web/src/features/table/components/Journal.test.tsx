import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TABLE_EVENTS, type TableAck } from "@epiquest/schemas";
import { describeChanges } from "@epiquest/schemas";
import { playerView } from "../test-fixtures";
import { GmJournalPanel, PlayerJournalPanel } from "./JournalPanels";

afterEach(cleanup);

const campaignId = playerView.campaignId;
const letter = {
  id: "0d1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5ef",
  title: "A letter",
  body: "Meet me at the old mill.\nCome alone.",
  isShared: false,
};

function spy(reply: TableAck = { ok: true, handoutId: letter.id }) {
  return vi.fn<(event: string, payload: unknown) => Promise<TableAck>>(() =>
    Promise.resolve(reply),
  );
}

describe("journal", () => {
  it("writes a new entry for the GM only", async () => {
    const send = spy();
    render(<GmJournalPanel campaignId={campaignId} handouts={[]} send={send} />);
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), {
      target: { value: " A letter " },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Text" }), {
      target: { value: letter.body },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.saveHandout, {
      campaignId,
      handout: { title: "A letter", body: letter.body, isShared: false },
    });
    expect(await screen.findByText('"A letter" saved, for you only.')).toBeDefined();
  });

  it("shares an entry, and asks before deleting one", async () => {
    const send = spy({ ok: true });
    render(<GmJournalPanel campaignId={campaignId} handouts={[letter]} send={send} />);
    fireEvent.click(screen.getByRole("button", { name: "Share A letter" }));
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.saveHandout, {
      campaignId,
      handout: { ...letter, isShared: true },
    });
    fireEvent.click(screen.getByRole("button", { name: "Edit A letter" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(send).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: 'Yes, delete "A letter"' }));
    expect(send).toHaveBeenLastCalledWith(TABLE_EVENTS.removeHandout, {
      campaignId,
      handoutId: letter.id,
    });
    expect(await screen.findByText('"A letter" deleted.')).toBeDefined();
  });

  it("shows players the shared entries and announces a new one", () => {
    const shared = { id: letter.id, title: letter.title, body: letter.body };
    render(<PlayerJournalPanel handouts={[shared]} />);
    expect(screen.getByRole("article", { name: "A letter" }).textContent).toContain("Come alone.");
    expect(describeChanges(playerView, { ...playerView, handouts: [shared] })).toEqual([
      "New in the journal: A letter.",
    ]);
  });

  it("has no accessibility violations", async () => {
    const { container } = render(
      <GmJournalPanel campaignId={campaignId} handouts={[letter]} send={spy()} />,
    );
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
