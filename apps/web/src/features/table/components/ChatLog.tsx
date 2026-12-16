import type { PlayerChatMessage, PlayerRoll } from "@epiquest/schemas";

export type ChatLogMessage = PlayerChatMessage & {
  /** GM side, and the player's own whispers: a message only the GM receives. */
  isWhisper?: boolean;
};
export type ChatLogRoll = PlayerRoll & { isSecret?: boolean };

type Entry =
  | { type: "message"; at: string; index: number; message: ChatLogMessage }
  | { type: "roll"; at: string; index: number; roll: ChatLogRoll };

const TIME = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

/** Messages and rolls in one log, newest first, like a virtual tabletop's chat. */
export function ChatLog({
  messages,
  rolls,
}: {
  messages: readonly ChatLogMessage[];
  rolls: readonly ChatLogRoll[];
}) {
  // Newest first; entries of the same instant (an attack and its damage) keep their order, reversed.
  const entries: Entry[] = [
    ...messages.map((message, index) => ({
      type: "message" as const,
      at: message.sentAt,
      index,
      message,
    })),
    ...rolls.map((roll, index) => ({ type: "roll" as const, at: roll.rolledAt, index, roll })),
  ].sort((a, b) => b.at.localeCompare(a.at) || b.index - a.index);

  if (entries.length === 0) return <p>No messages or rolls yet.</p>;
  return (
    <ol className="max-w-3xl space-y-1">
      {entries.map((entry) =>
        entry.type === "message" ? (
          <MessageEntry key={entry.message.id} message={entry.message} />
        ) : (
          <RollEntry key={entry.roll.id} roll={entry.roll} />
        ),
      )}
    </ol>
  );
}

function Time({ at }: { at: string }) {
  return (
    <time dateTime={at} className="mr-2 text-sm text-parchment-300">
      {TIME.format(new Date(at))}
    </time>
  );
}

function MessageEntry({ message }: { message: ChatLogMessage }) {
  return (
    <li
      className={`rounded border px-3 py-1 ${
        message.isWhisper === true
          ? "border-dashed border-ember-400 bg-tavern-750"
          : "border-tavern-700 bg-tavern-800"
      }`}
    >
      <Time at={message.sentAt} />
      {message.isWhisper === true ? <span className="mr-2 font-semibold">[To the GM]</span> : null}
      <span className="font-semibold">
        {message.speaker === null ? message.author.name : message.speaker}
      </span>
      {message.speaker === null ? null : <span className="text-sm text-parchment-300"> (GM)</span>}:{" "}
      <span className="whitespace-pre-wrap">{message.text}</span>
    </li>
  );
}

function RollEntry({ roll }: { roll: ChatLogRoll }) {
  return (
    <li className="rounded border border-tavern-700 bg-tavern-900 px-3 py-1">
      <Time at={roll.rolledAt} />
      {roll.isSecret === true ? <span className="mr-2 font-semibold">[Secret]</span> : null}
      <span className="font-semibold">{roll.author.name}</span> ·{" "}
      <span className="font-medium">{roll.label}</span> ({roll.expression}):{" "}
      <strong>{roll.total}</strong>{" "}
      {/* Engine detail: kept and dropped dice, rerolls (`2d20kh1 [15, (9)] + 5 = 20`). */}
      <span className="font-mono text-sm text-parchment-300">{roll.detail}</span>
    </li>
  );
}
