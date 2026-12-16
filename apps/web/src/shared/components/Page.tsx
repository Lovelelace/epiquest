import Link from "next/link";
import type { ReactNode } from "react";

const WIDTHS = { narrow: "max-w-2xl", medium: "max-w-4xl", wide: "max-w-6xl" } as const;

/**
 * A page of the tavern style: the dark ground with its ember glow, the body font, and the
 * content column. Each restyled page starts with it (ARCH-21).
 */
export function TavernPage({
  width = "medium",
  children,
}: {
  width?: keyof typeof WIDTHS;
  children: ReactNode;
}): React.JSX.Element {
  return (
    <div className="min-h-[calc(100vh-var(--main-menu-height))] bg-tavern-950 bg-[radial-gradient(ellipse_at_50%_-10%,color-mix(in_srgb,var(--color-ember-400)_20%,transparent),transparent_60%)] font-body text-parchment-100 [&_a:not([class])]:text-gold-400 [&_a:not([class])]:underline [&_a:not([class])]:underline-offset-2 [&_a:not([class]):hover]:text-gold-300">
      <main className={`mx-auto ${WIDTHS[width]} px-6 pt-10 pb-16`}>{children}</main>
    </div>
  );
}

/** The page's title block: way back, eyebrow, title with a badge, short description. */
export function PageHeader({
  back,
  eyebrow,
  title,
  badge,
  children,
}: {
  back?: { href: string; label: string };
  eyebrow?: string;
  title: ReactNode;
  badge?: ReactNode;
  children?: ReactNode;
}): React.JSX.Element {
  return (
    <header>
      {back ? (
        <p className="mb-3 text-sm">
          <Link href={back.href}>
            <span aria-hidden="true">← </span>
            {back.label}
          </Link>
        </p>
      ) : null}
      {eyebrow ? (
        <p className="text-xs font-semibold tracking-[0.18em] text-ember-400 uppercase">
          {eyebrow}
        </p>
      ) : null}
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl font-bold text-parchment-50 sm:text-4xl">{title}</h1>
        {badge}
      </div>
      {children ? <div className="mt-2 max-w-prose text-parchment-300">{children}</div> : null}
    </header>
  );
}

/** A section title inside a page. */
export function SectionTitle({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 id={id} className="font-display text-2xl font-bold text-parchment-50">
      {children}
    </h2>
  );
}
