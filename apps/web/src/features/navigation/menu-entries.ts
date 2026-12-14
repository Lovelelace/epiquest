/** An entry of the main menu. Features that are not built yet have a "coming soon" page. */
export interface MenuEntry {
  label: string;
  href: string;
  /** Short sentence that says what the section is for (home page, "coming soon" page). */
  summary: string;
  isAvailable: boolean;
  /** Issue that tracks the feature, for those that are not built yet. */
  issue?: number;
}

/** Product sections, in menu order. Single source of truth for the menu and the home page. */
export const MENU_ENTRIES: readonly MenuEntry[] = [
  {
    label: "Games",
    href: "/games",
    summary: "Find your campaigns and open the table, in the GM view or the player view.",
    isAvailable: true,
  },
  {
    label: "Characters",
    href: "/characters",
    summary: "Create a character step by step and view their character sheet.",
    isAvailable: true,
  },
  {
    label: "Dice",
    href: "/dice",
    summary: "Roll dice in 5e notation, with the history and the odds.",
    isAvailable: true,
  },
  {
    label: "Bestiary",
    href: "/bestiary",
    summary: "Search SRD monsters by name, type or challenge rating and read their stat block.",
    isAvailable: false,
    issue: 101,
  },
  {
    label: "Encounters",
    href: "/encounters",
    summary: "Build an encounter and see how difficult it is for the party.",
    isAvailable: false,
    issue: 102,
  },
  {
    label: "Maps",
    href: "/maps",
    summary: "Draw a map with walls, doors and a background image, and manage the fog of war.",
    isAvailable: false,
    issue: 89,
  },
  {
    label: "Combat",
    href: "/combat",
    summary: "Track initiative, resolve attacks and apply effects, with the GM always in control.",
    isAvailable: false,
    issue: 104,
  },
  {
    label: "Rules",
    href: "/rules",
    summary: "Look up the spells, items and rules of the SRD 5.1.",
    isAvailable: false,
    issue: 11,
  },
];

/** Account links, shown separately in the menu. */
export const ACCOUNT_ENTRIES: readonly MenuEntry[] = [
  {
    label: "Sign in",
    href: "/sign-in",
    summary: "Sign in to find your games and your characters.",
    isAvailable: true,
  },
  {
    label: "Create an account",
    href: "/sign-up",
    summary: "Create an account to start games and invite your players.",
    isAvailable: true,
  },
];

const ISSUES_URL = "https://github.com/Lovelelace/epiquest/issues";

/** URL of the issue that tracks a feature. */
export function issueUrl(issue: number): string {
  return `${ISSUES_URL}/${issue}`;
}

/** True if `pathname` is the entry's page or one of its sub-pages. */
export function isCurrentSection(entryHref: string, pathname: string): boolean {
  return pathname === entryHref || pathname.startsWith(`${entryHref}/`);
}

/** True on a game table (GM or player view): the menu shrinks to a slim bar there. */
export function isTablePage(pathname: string): boolean {
  return /^\/campaigns\/[^/]+\/(gm|players)\/?$/.test(pathname);
}

/** Finds an entry by its URL, for the "coming soon" pages. */
export function menuEntry(href: string): MenuEntry {
  const entry = [...MENU_ENTRIES, ...ACCOUNT_ENTRIES].find((candidate) => candidate.href === href);
  if (!entry) throw new Error(`No menu entry for ${href}`);
  return entry;
}
