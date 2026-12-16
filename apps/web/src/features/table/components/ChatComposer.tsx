"use client";

import {
  CHAT_MESSAGE_MAX_LENGTH,
  TABLE_EVENTS,
  type ChatRecipient,
  type TableToken,
} from "@epiquest/schemas";
import { useId, useState, type FormEvent, type KeyboardEvent } from "react";
import type { SendAction } from "./GmControls";

/**
 * Message box of the chat. Players choose between the whole table and a whisper to the GM; the GM
 * can speak as one of the tokens ("Goblin Boss: You shall not pass!"). Enter sends, Shift+Enter
 * starts a new line.
 */
export function ChatComposer({
  campaignId,
  send,
  speakers,
  onWhisper,
}: {
  campaignId: string;
  send: SendAction;
  /** GM only: the tokens the GM can speak as. */
  speakers?: readonly Pick<TableToken, "id" | "name">[];
  /** Player only: a whisper the player sent, which their view will never receive. */
  onWhisper?: (text: string) => void;
}) {
  const ids = useId();
  const [text, setText] = useState("");
  const [to, setTo] = useState<ChatRecipient>("everyone");
  const [speaker, setSpeaker] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const isGm = speakers !== undefined;

  async function submit(): Promise<void> {
    const message = text.trim();
    if (message === "" || busy) return;
    setBusy(true);
    const recipient = isGm ? "everyone" : to;
    const ack = await send(TABLE_EVENTS.chat, {
      campaignId,
      text: message,
      to: recipient,
      speakerTokenId: isGm && speaker !== "" ? speaker : null,
    });
    setBusy(false);
    if (!ack.ok) {
      setFeedback(`Not sent: ${ack.error.message}`);
      return;
    }
    setText("");
    if (recipient === "gm") onWhisper?.(message);
    setFeedback(recipient === "gm" ? "Whispered to the GM." : "");
  }

  function onSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void submit();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-2" aria-labelledby={`${ids}-title`}>
      <h2 id={`${ids}-title`} className="text-lg font-semibold">
        Chat
      </h2>
      <label className="flex flex-col gap-1">
        Message
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          maxLength={CHAT_MESSAGE_MAX_LENGTH}
          rows={2}
          aria-describedby={`${ids}-hint`}
          className="rounded border border-slate-500 px-2 py-1"
        />
      </label>
      <p id={`${ids}-hint`} className="text-sm text-slate-700">
        Enter sends, Shift+Enter starts a new line.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        {isGm ? (
          <label className="flex flex-col gap-1">
            Speak as
            <select
              value={speaker}
              onChange={(event) => setSpeaker(event.target.value)}
              className="rounded border border-slate-500 px-2 py-1"
            >
              <option value="">Yourself</option>
              {speakers.map((token) => (
                <option key={token.id} value={token.id}>
                  {token.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <fieldset className="flex gap-3">
            <legend className="sr-only">Send to</legend>
            <label className="flex items-center gap-1">
              <input
                type="radio"
                name={`${ids}-to`}
                className="h-5 w-5"
                checked={to === "everyone"}
                onChange={() => setTo("everyone")}
              />
              The whole table
            </label>
            <label className="flex items-center gap-1">
              <input
                type="radio"
                name={`${ids}-to`}
                className="h-5 w-5"
                checked={to === "gm"}
                onChange={() => setTo("gm")}
              />
              The GM only
            </label>
          </fieldset>
        )}
        <button
          type="submit"
          disabled={busy || text.trim() === ""}
          className="min-h-6 rounded border-2 border-slate-900 bg-slate-900 px-3 py-1 font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Send
        </button>
      </div>
      <p role="status" className="min-h-5 text-sm">
        {feedback}
      </p>
    </form>
  );
}
