"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { ACCOUNT_ENTRIES, isCurrentSection, MENU_ENTRIES, type MenuEntry } from "../menu-entries";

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
      className={`${className} ${isCurrent ? "bg-slate-800 text-amber-300" : ""}`}
    >
      {entry.label}
      {entry.isAvailable ? null : (
        <span className="ml-1 text-xs text-slate-300">
          <span className="sr-only"> (</span>bientôt<span className="sr-only">)</span>
        </span>
      )}
    </Link>
  );
}

const LINK_CLASS =
  "block rounded px-2 py-2 text-slate-100 underline-offset-4 hover:underline xl:inline-block xl:px-1.5 xl:text-sm whitespace-nowrap";

/** Menu principal : sections du produit et accès au compte, présent sur toutes les pages. */
export function MainMenu(): React.JSX.Element {
  const pathname = usePathname() ?? "/";
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();

  // Le menu replié se referme à chaque changement de page.
  useEffect(() => setIsOpen(false), [pathname]);

  return (
    <header className="relative z-40 h-(--main-menu-height) border-b border-slate-800 bg-slate-950 text-slate-50">
      <div className="mx-auto flex h-full max-w-7xl items-center gap-3 px-4">
        <Link
          href="/"
          aria-current={pathname === "/" ? "page" : undefined}
          className="font-serif text-xl font-bold text-amber-300"
        >
          EpiQuest
        </Link>
        <button
          type="button"
          className="ml-auto rounded border border-slate-600 px-3 py-1 xl:hidden"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => setIsOpen((wasOpen) => !wasOpen)}
        >
          Menu
        </button>
        <div
          id={panelId}
          className={`${isOpen ? "block" : "hidden"} absolute inset-x-0 top-full border-b border-slate-800 bg-slate-950 p-4 xl:static xl:flex xl:flex-1 xl:items-center xl:border-0 xl:p-0`}
        >
          <nav aria-label="Menu principal" className="xl:flex-1">
            <ul className="xl:flex xl:gap-0.5">
              {MENU_ENTRIES.map((entry) => (
                <li key={entry.href}>
                  <MenuLink entry={entry} pathname={pathname} className={LINK_CLASS} />
                </li>
              ))}
            </ul>
          </nav>
          <nav
            aria-label="Compte"
            className="mt-4 border-t border-slate-800 pt-4 xl:mt-0 xl:border-0 xl:pt-0"
          >
            <ul className="xl:flex xl:gap-0.5">
              {ACCOUNT_ENTRIES.map((entry) => (
                <li key={entry.href}>
                  <MenuLink entry={entry} pathname={pathname} className={LINK_CLASS} />
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </header>
  );
}
