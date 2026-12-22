import type { Account, AppSession } from "@epiquest/schemas";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ApiError, onSessionExpired, setSessionToken } from "../../shared/api";
import { getCurrentAccount, logout } from "./api";
import { deleteStoredToken, readStoredToken, storeToken } from "./session-storage";

/**
 * `loading` until the server has said who is signed in; `unreachable` when a session is stored
 * but the server does not answer: it is kept for the next try.
 */
export type AccountState =
  | { status: "loading" }
  | { status: "unreachable" }
  | { status: "signed-out" }
  | { status: "signed-in"; account: Account };

interface AccountContextValue {
  state: AccountState;
  /** Call after a successful sign-in or sign-up. */
  signedIn: (session: AppSession) => Promise<void>;
  signOut: () => Promise<void>;
  /** Asks the server again, after `unreachable`. */
  retry: () => Promise<void>;
}

const AccountContext = createContext<AccountContextValue | null>(null);

/** Keeps the signed-in account for the whole app and its session on the phone. */
export function AccountProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [state, setState] = useState<AccountState>({ status: "loading" });

  const restore = useCallback(async () => {
    const token = await readStoredToken();
    if (!token) return setState({ status: "signed-out" });
    setSessionToken(token);
    try {
      setState({ status: "signed-in", account: await getCurrentAccount() });
    } catch (error) {
      // A refused session is already forgotten by `onSessionExpired`.
      if (error instanceof ApiError && error.status === 401) return;
      setState({ status: "unreachable" });
    }
  }, []);

  useEffect(() => {
    const stopListening = onSessionExpired(() => {
      setState({ status: "signed-out" });
      deleteStoredToken().catch(() => undefined);
    });
    void restore();
    return stopListening;
  }, [restore]);

  const signedIn = useCallback(async ({ token, account }: AppSession) => {
    setSessionToken(token);
    setState({ status: "signed-in", account });
    // Not stored (phone without a working keystore): signed in until the app closes.
    await storeToken(token).catch(() => undefined);
  }, []);

  const signOut = useCallback(async () => {
    // Without an answer, the phone still forgets the session: it then expires on the server.
    await logout().catch(() => undefined);
    setSessionToken(null);
    // A failing storage must not keep anyone signed in: the server has closed the session.
    await deleteStoredToken().catch(() => undefined);
    setState({ status: "signed-out" });
  }, []);

  const retry = useCallback(async () => {
    setState({ status: "loading" });
    await restore();
  }, [restore]);

  const value = useMemo(
    () => ({ state, signedIn, signOut, retry }),
    [state, signedIn, signOut, retry],
  );
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

/** Signed-in account and session actions. */
export function useAccount(): AccountContextValue {
  const context = useContext(AccountContext);
  if (!context) throw new Error("useAccount is used outside AccountProvider.");
  return context;
}
