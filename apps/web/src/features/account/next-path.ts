/**
 * The page to go back to after signing in, from `?next=`: only a path of this site
 * (`/join/K7QM2XTA`), never another site (`//evil.example`, `https://…`, `/\evil`). Otherwise the
 * home page.
 */
export function safeNextPath(next: string | string[] | undefined): string {
  const value = Array.isArray(next) ? next[0] : next;
  if (value === undefined || !value.startsWith("/")) return "/";
  if (value.startsWith("//") || value.startsWith("/\\")) return "/";
  return value;
}

/** `?next=…` to carry over between the sign-in and sign-up pages, empty for the home page. */
export function nextQuery(next: string): string {
  return next === "/" ? "" : `?next=${encodeURIComponent(next)}`;
}
