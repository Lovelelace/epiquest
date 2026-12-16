const SAME_SITE = "http://same.site";

/**
 * The page to go back to after signing in, from `?next=`: only a path of this site
 * (`/join/K7QM2XTA`), never another site (`//evil.example`, `https://…`, `/\evil`, or
 * `/<tab>/evil.example`, which URL parsing turns into `//evil.example`). Otherwise the home page.
 */
export function safeNextPath(next: string | string[] | undefined): string {
  const value = Array.isArray(next) ? next[0] : next;
  if (value === undefined || !value.startsWith("/")) return "/";
  // Spaces and control characters are dropped or rewritten by URL parsing: never let them through.
  if (/[\s\\]/.test(value) || [...value].some((c) => c.charCodeAt(0) < 0x20 || c === "\x7f"))
    return "/";
  if (value.startsWith("//")) return "/";
  try {
    const url = new URL(value, SAME_SITE);
    if (url.origin !== SAME_SITE) return "/";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
}

/** `?next=…` to carry over between the sign-in and sign-up pages, empty for the home page. */
export function nextQuery(next: string): string {
  return next === "/" ? "" : `?next=${encodeURIComponent(next)}`;
}
