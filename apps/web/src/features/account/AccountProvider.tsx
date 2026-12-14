"use client";

import type { Account } from "@epiquest/schemas";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { getCurrentAccount, logout } from "./api";

/** `loading` until the API has said who is signed in. */
export type AccountState =
  { status: "loading" } | { status: "signed-out" } | { status: "signed-in"; account: Account };

interface AccountContextValue {
  state: AccountState;
  /** Call after a successful sign-in or sign-up. */
  signedIn: (account: Account) => void;
  signOut: () => Promise<void>;
}

const AccountContext = createContext<AccountContextValue | null>(null);

/** Keeps the signed-in account for the whole app, read once on load via `GET /auth/me`. */
export function AccountProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [state, setState] = useState<AccountState>({ status: "loading" });

  useEffect(() => {
    let isActive = true;
    getCurrentAccount()
      .then((account) => {
        if (isActive)
          setState(account ? { status: "signed-in", account } : { status: "signed-out" });
      })
      // API unreachable: show the site as for a visitor.
      .catch(() => isActive && setState({ status: "signed-out" }));
    return () => {
      isActive = false;
    };
  }, []);

  const signedIn = useCallback((account: Account) => {
    setState({ status: "signed-in", account });
  }, []);

  const signOut = useCallback(async () => {
    await logout();
    setState({ status: "signed-out" });
  }, []);

  const value = useMemo(() => ({ state, signedIn, signOut }), [state, signedIn, signOut]);
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

/** Signed-in account and session actions. Outside `AccountProvider`, nobody is signed in. */
export function useAccount(): AccountContextValue {
  return useContext(AccountContext) ?? SIGNED_OUT;
}

const SIGNED_OUT: AccountContextValue = {
  state: { status: "signed-out" },
  signedIn: () => undefined,
  signOut: async () => undefined,
};
