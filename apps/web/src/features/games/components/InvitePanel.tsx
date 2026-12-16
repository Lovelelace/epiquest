"use client";

import { formatInviteCode, type Campaign } from "@epiquest/schemas";
import { useEffect, useState } from "react";
import { Button, Card } from "@/shared/components";
import { gamesPaths } from "../paths";

/**
 * The invitation: code and link to share (every member), and for the GM a new code or closing
 * invitations.
 */
export function InvitePanel({
  game,
  isBusy,
  onNewCode,
  onClose,
}: {
  game: Campaign;
  isBusy: boolean;
  onNewCode: () => void;
  onClose: () => void;
}): React.JSX.Element {
  const isGm = game.myRole === "gm";
  const [copied, setCopied] = useState("");
  const [origin, setOrigin] = useState("");
  // The address of the site is only known in the browser.
  useEffect(() => setOrigin(window.location.origin), []);

  if (game.inviteCode === null) {
    return (
      <Card tone="dashed">
        <h2 className="font-display text-lg font-bold text-parchment-50">Invitations are closed</h2>
        <p className="mt-2 text-sm text-parchment-300">
          {isGm
            ? "Nobody can join. Open them again with a new code."
            : "The GM closed invitations: nobody can join for now."}
        </p>
        {isGm ? (
          <Button size="sm" className="mt-3" disabled={isBusy} onClick={onNewCode}>
            Open invitations
          </Button>
        ) : null}
      </Card>
    );
  }

  const code = formatInviteCode(game.inviteCode);
  const link = `${origin}${gamesPaths.join(game.inviteCode)}`;

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(`${what} copied.`);
    } catch {
      setCopied(`Could not copy the ${what.toLowerCase()}: select it and copy it by hand.`);
    }
  }

  return (
    <Card tone="highlight">
      <h2 className="font-display text-xl font-bold text-parchment-50">
        {isGm ? "Invite players" : "Invite a friend"}
      </h2>
      <p className="mt-2 text-sm text-parchment-300">
        Share the code or the link. Players sign in, see the game, then join.
      </p>
      <p className="mt-4 text-xs font-bold tracking-[0.14em] text-ember-400 uppercase">Code</p>
      <p className="mt-1 font-mono text-3xl font-bold tracking-[0.14em] text-gold-400">{code}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => void copy(link, "Link")}>
          Copy the link
        </Button>
        <Button size="sm" variant="quiet" onClick={() => void copy(code, "Code")}>
          Copy the code
        </Button>
      </div>
      <p className="mt-2 text-sm break-all text-parchment-400">{link}</p>
      <p role="status" className="mt-1 min-h-5 text-sm text-success-300">
        {copied}
      </p>
      {isGm ? (
        <>
          <hr className="my-4 border-tavern-700" />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="quiet" disabled={isBusy} onClick={onNewCode}>
              New code
            </Button>
            <Button size="sm" variant="quiet" disabled={isBusy} onClick={onClose}>
              Close invitations
            </Button>
          </div>
          <p className="mt-2 text-sm text-parchment-400">
            A new code stops the old one from working.
          </p>
        </>
      ) : null}
    </Card>
  );
}
