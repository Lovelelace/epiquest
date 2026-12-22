import type { SessionHandshake } from "../auth/request-token.js";

/**
 * What the table needs from accounts and games (ARCH-14): who a connection is, from its session, and when a game's members change. Tests and the demo-only table use `NoAccounts`.
 */
export interface TableAccounts {
  /** The account of a handshake's session (the web's cookie or the app's token), or `null`. */
  accountIdOf(handshake: SessionHandshake): Promise<string | null>;
  /** Calls `listener` after each change to a game's members; returns the function that stops it. */
  onMembersChanged(listener: (campaignId: string) => void): () => void;
}

export const TABLE_ACCOUNTS = Symbol("TABLE_ACCOUNTS");

/** No accounts: only the demo users exist. */
export const NoAccounts: TableAccounts = {
  accountIdOf: () => Promise.resolve(null),
  onMembersChanged: () => () => undefined,
};

/** The two services the real table uses, as the features export them. */
export interface AccountSessions {
  optionalAccountForHandshake(handshake: SessionHandshake): Promise<{ id: string } | null>;
}
export interface GameChanges {
  onChanged(listener: (campaignId: string) => void): () => void;
}

export function accountsFrom(sessions: AccountSessions, changes: GameChanges): TableAccounts {
  return {
    accountIdOf: async (handshake) =>
      (await sessions.optionalAccountForHandshake(handshake))?.id ?? null,
    onMembersChanged: (listener) => changes.onChanged(listener),
  };
}
