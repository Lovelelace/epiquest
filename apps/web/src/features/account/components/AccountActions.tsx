"use client";

import Link from "next/link";
import { useAccount } from "../AccountProvider";

/** Appel à l'action de l'accueil : s'inscrire ou se connecter, ou reprendre ses parties. */
export function AccountActions(): React.JSX.Element | null {
  const { state } = useAccount();
  if (state.status === "loading") return null;
  if (state.status === "signed-in") {
    return (
      <p className="mt-6 flex flex-wrap items-center gap-3">
        <span>Bonjour {state.account.displayName} !</span>
        <Link href="/parties" className="rounded bg-slate-900 px-4 py-2 font-semibold text-white">
          Mes parties
        </Link>
      </p>
    );
  }
  return (
    <p className="mt-6 flex flex-wrap gap-3">
      <Link href="/inscription" className="rounded bg-slate-900 px-4 py-2 font-semibold text-white">
        Créer un compte
      </Link>
      <Link href="/connexion" className="rounded border border-slate-900 px-4 py-2 font-semibold">
        Se connecter
      </Link>
    </p>
  );
}
