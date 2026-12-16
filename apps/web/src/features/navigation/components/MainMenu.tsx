"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { useAccount } from "@/features/account";
import {
  ACCOUNT_ENTRIES,
  isCurrentSection,
  isTablePage,
  MENU_ENTRIES,
  type MenuEntry,
} from "../menu-entries";

function MenuLink({
  entry,
  pathname,
  className,
}: {
  entry: MenuEntry;
  pathname: string;
  className: string;
}): React.JSX.Element {
  const isCurrent = isCurrentSection(entry.href, pathname);
  return (
    <Link
      href={entry.href}
      aria-current={isCurrent ? "page" : undefined}
      className={`${className} ${isCurrent ? "bg-tavern-750 font-semibold text-gold-400 shadow-[inset_0_-2px_0_var(--color-gold-400)]" : ""}`}
    >
      {entry.label}
      {entry.isAvailable ? null : (
        <span className="ml-1 text-xs text-parchment-400">
          <span className="sr-only"> (</span>soon<span className="sr-only">)</span>
        </span>
      )}
    </Link>
  );
}

/** Sign-in links, or the signed-in account and the sign-out button. */
function AccountLinks({ pathname }: { pathname: string }): React.JSX.Element | null {
  const { state, signOut } = useAccount();
  const [error, setError] = useState("");
  // Nothing until the API has answered: avoids showing "Sign in" to a signed-in account.
  if (state.status === "loading") return null;
  if (state.status === "signed-out") {
    return (
      <ul className="xl:flex xl:gap-0.5">
        {ACCOUNT_ENTRIES.map((entry) => (
          <li key={entry.href}>
            <MenuLink entry={entry} pathname={pathname} className={LINK_CLASS} />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 xl:flex-nowrap">
      <p className="px-2 text-parchment-400 xl:px-1.5 xl:text-sm">
        <span className="sr-only">Signed in as </span>
        <span className="font-semibold text-parchment-50">{state.account.displayName}</span>
      </p>
      <button
        type="button"
        className="rounded-md border border-tavern-600 px-2 py-1 text-parchment-100 hover:border-gold-400 xl:text-sm whitespace-nowrap"
        onClick={() => {
          setError("");
          signOut().catch(() => setError("Sign-out failed. Please try again."));
        }}
      >
        Sign out
      </button>
      <p role="alert" className="text-sm text-danger-300">
        {error}
      </p>
    </div>
  );
}

const LINK_CLASS =
  "block rounded-md px-2 py-2 text-parchment-300 underline-offset-4 hover:text-gold-300 hover:underline xl:inline-block xl:px-2 xl:text-sm whitespace-nowrap";

/**
 * Main menu: product sections and account access, shown on every page. On a game table it shrinks
 * to a slim bar (logo, way back to the games, Menu button) so the map gets the screen; the full
 * menu stays one click away.
 */
export function MainMenu(): React.JSX.Element {
  const pathname = usePathname() ?? "/";
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();
  const isSlim = isTablePage(pathname);

  // The collapsed menu closes on every page change.
  useEffect(() => setIsOpen(false), [pathname]);

  return (
    <header
      className={`relative z-40 border-b border-tavern-700 bg-tavern-night font-body text-parchment-100 ${isSlim ? "h-(--table-menu-height)" : "h-(--main-menu-height)"}`}
    >
      <div className={`flex h-full items-center gap-3 px-4 ${isSlim ? "" : "mx-auto max-w-7xl"}`}>
        <Link
          href="/"
          aria-current={pathname === "/" ? "page" : undefined}
          className="flex items-center gap-2 font-display text-xl font-bold text-gold-400"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden="true"
          >
            <path d="M12 2l9 5v10l-9 5-9-5V7z" />
            <path d="M12 8l-6 9h12z" />
          </svg>
          EpiQuest
        </Link>
        {isSlim ? (
          <Link href="/games" className="text-sm text-gold-400 underline underline-offset-4">
            <span aria-hidden="true">← </span>Back to games
          </Link>
        ) : null}
        <button
          type="button"
          className={`ml-auto rounded-md border border-tavern-600 px-3 py-1 ${isSlim ? "text-sm" : "xl:hidden"}`}
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => setIsOpen((wasOpen) => !wasOpen)}
        >
          Menu
        </button>
        <div
          id={panelId}
          className={`${isOpen ? "block" : "hidden"} absolute inset-x-0 top-full border-b border-tavern-700 bg-tavern-night p-4 ${isSlim ? "" : "xl:static xl:flex xl:flex-1 xl:items-center xl:border-0 xl:p-0"}`}
        >
          <nav aria-label="Main menu" className="xl:flex-1">
            <ul className="xl:flex xl:gap-0.5">
              {MENU_ENTRIES.map((entry) => (
                <li key={entry.href}>
                  <MenuLink entry={entry} pathname={pathname} className={LINK_CLASS} />
                </li>
              ))}
            </ul>
          </nav>
          <nav
            aria-label="Account"
            className="mt-4 border-t border-tavern-700 pt-4 xl:mt-0 xl:border-0 xl:pt-0"
          >
            <AccountLinks pathname={pathname} />
          </nav>
        </div>
      </div>
    </header>
  );
}
