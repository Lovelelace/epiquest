"use client";

import type { Account } from "@epiquest/schemas";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { getCurrentAccount, logout } from "./api";

/** `loading` tant que l'API n'a pas dit qui est connecté. */
export type AccountState =
  { status: "loading" } | { status: "signed-out" } | { status: "signed-in"; account: Account };

interface AccountContextValue {
  state: AccountState;
  /** À appeler après une connexion ou une inscription réussie. */
  signedIn: (account: Account) => void;
  signOut: () => Promise<void>;
}

const AccountContext = createContext<AccountContextValue | null>(null);

/** Garde le compte connecté pour toute l'app, lu une fois au chargement via `GET /auth/me`. */
export function AccountProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [state, setState] = useState<AccountState>({ status: "loading" });

  useEffect(() => {
    let isActive = true;
    getCurrentAccount()
      .then((account) => {
        if (isActive)
          setState(account ? { status: "signed-in", account } : { status: "signed-out" });
      })
      // API injoignable : on affiche le site comme pour un visiteur.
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

/** Compte connecté et actions de session. Hors `AccountProvider`, personne n'est connecté. */
export function useAccount(): AccountContextValue {
  return useContext(AccountContext) ?? SIGNED_OUT;
}

const SIGNED_OUT: AccountContextValue = {
  state: { status: "signed-out" },
  signedIn: () => undefined,
  signOut: async () => undefined,
};
