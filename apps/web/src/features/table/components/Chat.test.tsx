import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TABLE_EVENTS, type TableAck } from "@epiquest/schemas";
import { describeChanges } from "@epiquest/schemas";
import { gmState, playerView } from "../test-fixtures";
import { ChatComposer } from "./ChatComposer";
import { ChatLog } from "./ChatLog";

afterEach(cleanup);

const campaignId = gmState.campaignId;
const message = {
  id: "0d1e2f3a-4b5c-4d6e-8f70-81a2b3c4d5ee",
  author: { id: "demo-player-1", name: "Player 1" },
  speaker: null,
  text: "I open the door.",
  sentAt: "2026-12-15T10:00:00.000Z",
};

function spy() {
  return vi.fn<(event: string, payload: unknown) => Promise<TableAck>>(() =>
    Promise.resolve({ ok: true }),
  );
}

describe("ChatComposer", () => {
  it("sends a player's message to the whole table with Enter", () => {
    const send = spy();
    render(<ChatComposer campaignId={campaignId} send={send} />);
    const box = screen.getByRole("textbox", { name: "Message" });
    fireEvent.change(box, { target: { value: "Hello " } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(send).toHaveBeenCalledWith(TABLE_EVENTS.chat, {
      campaignId,
      text: "Hello",
      to: "everyone",
      speakerTokenId: null,
    });
  });

  it("whispers to the GM and keeps a copy for the player", async () => {
    const send = spy();
    const onWhisper = vi.fn();
    render(<ChatComposer campaignId={campaignId} send={send} onWhisper={onWhisper} />);
    fireEvent.click(screen.getByRole("radio", { name: "The GM only" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Message" }), {
      target: { value: "I pocket the gem." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Whispered to the GM.")).toBeDefined();
    expect(send.mock.calls[0]?.[1]).toMatchObject({ to: "gm" });
    expect(onWhisper).toHaveBeenCalledWith("I pocket the gem.");
  });

  it("lets the GM speak as a token", () => {
    const send = spy();
    const [lyra, boss] = gmState.tokens;
    render(<ChatComposer campaignId={campaignId} send={send} speakers={[lyra!, boss!]} />);
    fireEvent.change(screen.getByLabelText("Speak as"), { target: { value: boss!.id } });
    fireEvent.change(screen.getByRole("textbox", { name: "Message" }), {
      target: { value: "You shall not pass!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(send.mock.calls[0]?.[1]).toMatchObject({ speakerTokenId: boss!.id, to: "everyone" });
  });

  it("has no accessibility violations", async () => {
    const { container } = render(<ChatComposer campaignId={campaignId} send={spy()} />);
    expect((await axe.run(container)).violations).toEqual([]);
  });
});

describe("ChatLog", () => {
  it("mixes messages and rolls, newest first", () => {
    const roll = { ...playerView.rolls[0]!, rolledAt: "2026-12-15T10:05:00.000Z" };
    render(
      <ChatLog
        messages={[
          message,
          {
            ...message,
            id: "w1",
            text: "Psst",
            isWhisper: true,
            sentAt: "2026-12-15T10:06:00.000Z",
          },
        ]}
        rolls={[roll]}
      />,
    );
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      expect.stringContaining("[To the GM]Player 1: Psst"),
      expect.stringContaining(roll.label),
      expect.stringContaining("Player 1: I open the door."),
    ]);
  });

  it("shows the latest of rolls made in the same instant first", () => {
    const first = {
      ...playerView.rolls[0]!,
      id: "r1",
      label: "Attack",
      rolledAt: "2026-12-15T10:00:00.000Z",
    };
    const second = { ...first, id: "r2", label: "Damage" };
    render(<ChatLog messages={[]} rolls={[first, second]} />);
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items.map((item) => item.textContent?.includes("Damage"))).toEqual([true, false]);
  });

  it("announces new messages to players", () => {
    const next = { ...playerView, chat: [{ ...message, speaker: "Goblin Boss", text: "Leave!" }] };
    expect(describeChanges(playerView, next)).toEqual(["Goblin Boss says: Leave!"]);
  });
});
