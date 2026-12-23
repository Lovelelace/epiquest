/**
 * Session token sent with every API call, kept in memory. The account feature sets it at launch,
 * at sign-in and at sign-out; it is also the one that stores it on the phone.
 */
let token: string | null = null;
let onExpired: (() => void) | null = null;

export function setSessionToken(next: string | null): void {
  token = next;
}

export function sessionToken(): string | null {
  return token;
}

/** Registers what to do when the server no longer accepts the session. Returns the undo. */
export function onSessionExpired(listener: () => void): () => void {
  onExpired = listener;
  return () => {
    if (onExpired === listener) onExpired = null;
  };
}

/** The server refused `refused`: forgets it, unless another session replaced it meanwhile. */
export function expireSession(refused: string): void {
  if (token !== refused) return;
  token = null;
  onExpired?.();
}
