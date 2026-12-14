"use client";

import Link from "next/link";
import { useAccount } from "../AccountProvider";

/** Home page call to action: sign up or sign in, or get back to your games. */
export function AccountActions(): React.JSX.Element | null {
  const { state } = useAccount();
  if (state.status === "loading") return null;
  if (state.status === "signed-in") {
    return (
      <p className="mt-6 flex flex-wrap items-center gap-3">
        <span>Hello, {state.account.displayName}!</span>
        <Link href="/games" className="rounded bg-slate-900 px-4 py-2 font-semibold text-white">
          My games
        </Link>
      </p>
    );
  }
  return (
    <p className="mt-6 flex flex-wrap gap-3">
      <Link href="/sign-up" className="rounded bg-slate-900 px-4 py-2 font-semibold text-white">
        Create an account
      </Link>
      <Link href="/sign-in" className="rounded border border-slate-900 px-4 py-2 font-semibold">
        Sign in
      </Link>
    </p>
  );
}
