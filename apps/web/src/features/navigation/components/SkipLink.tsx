export const MAIN_CONTENT_ID = "contenu";

/** Lien d'évitement : premier élément focusable de chaque page (A11Y). */
export function SkipLink(): React.JSX.Element {
  return (
    <a
      href={`#${MAIN_CONTENT_ID}`}
      className="sr-only z-50 rounded bg-amber-300 px-4 py-2 font-semibold text-slate-950 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
    >
      Aller au contenu
    </a>
  );
}
