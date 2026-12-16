import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TABLE_EVENTS, type TableAck } from "@epiquest/schemas";
import { GmSavePoints } from "./GmSavePoints";

afterEach(cleanup);

const campaignId = "5e0c4a3b-2d1f-4e6a-9b8c-7d6e5f4a3b2c";
const snapshot = {
  id: "0d1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5ef",
  name: "End of session 3",
  createdAt: "2026-12-15T20:30:00.000Z",
};

function server() {
  return vi.fn<(event: string, payload: unknown) => Promise<TableAck>>((event) =>
    Promise.resolve(
      event === TABLE_EVENTS.listSnapshots
        ? { ok: true, snapshots: [snapshot] }
        : event === TABLE_EVENTS.saveSnapshot
          ? { ok: true, snapshotId: snapshot.id }
          : { ok: true },
    ),
  );
}

/** Opens the section, which reads the list. */
function open(): void {
  const details = screen.getByText("Save points").closest("details")!;
  details.open = true;
  fireEvent(details, new Event("toggle"));
}

describe("GmSavePoints", () => {
  it("lists the save points and saves a new one", async () => {
    const send = server();
    render(<GmSavePoints campaignId={campaignId} send={send} />);
    open();
    expect(await screen.findByRole("button", { name: "Restore End of session 3" })).toBeDefined();
    fireEvent.change(screen.getByLabelText("Name of the save point"), {
      target: { value: "Before the ambush" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save the table" }));
    expect(await screen.findByText("Table saved as “Before the ambush”.")).toBeDefined();
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.saveSnapshot, {
      campaignId,
      name: "Before the ambush",
    });
  });

  it("asks before bringing the table back", async () => {
    const send = server();
    render(<GmSavePoints campaignId={campaignId} send={send} />);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Restore End of session 3" }));
    expect(send).not.toHaveBeenCalledWith(TABLE_EVENTS.restoreSnapshot, expect.anything());
    fireEvent.click(screen.getByRole("button", { name: "Yes, go back to “End of session 3”" }));
    expect(await screen.findByText("Table back to “End of session 3” for everyone.")).toBeDefined();
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.restoreSnapshot, {
      campaignId,
      snapshotId: snapshot.id,
    });
  });

  it("has no accessibility violations", async () => {
    const { container } = render(<GmSavePoints campaignId={campaignId} send={server()} />);
    open();
    await screen.findByRole("button", { name: "Restore End of session 3" });
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
