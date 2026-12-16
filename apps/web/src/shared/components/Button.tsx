import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";

/**
 * - `primary`: the page's main action (gold).
 * - `secondary`: a second action beside it (gold outline).
 * - `quiet`: actions in a list or a panel.
 * - `danger`: confirms something that cannot be undone.
 * - `danger-quiet`: opens such a confirmation, in a list.
 */
export type ButtonVariant = "primary" | "secondary" | "quiet" | "danger" | "danger-quiet";
export type ButtonSize = "md" | "sm";

const BASE =
  "inline-flex items-center justify-center gap-2 font-body font-semibold no-underline transition-colors disabled:cursor-not-allowed disabled:opacity-60";

const SIZES: Record<ButtonSize, string> = {
  md: "min-h-11 rounded-lg px-5 py-2.5 text-base",
  sm: "min-h-9 rounded-md px-3 py-1.5 text-sm",
};

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-linear-to-b from-gold-300 to-gold-500 font-bold text-ink shadow-[0_0_0_1px_var(--color-gold-700),0_6px_18px_color-mix(in_srgb,var(--color-gold-500)_25%,transparent)] hover:to-gold-400",
  secondary: "border border-gold-400 bg-tavern-800 text-gold-400 hover:bg-tavern-750",
  quiet: "border border-tavern-600 bg-tavern-800 text-parchment-100 hover:border-gold-400",
  danger: "bg-danger-500 font-bold text-white hover:bg-danger-600",
  "danger-quiet": "border border-danger-600 bg-tavern-800 text-danger-300 hover:bg-tavern-750",
};

/** Classes of a button, for the rare element that cannot be `Button` or `ButtonLink`. */
export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md"): string {
  return `${BASE} ${SIZES[size]} ${VARIANTS[variant]}`;
}

interface StyleProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

/** A button of the shared style. `type` defaults to `button`, never an accidental submit. */
export function Button({
  variant,
  size,
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> &
  StyleProps & { ref?: Ref<HTMLButtonElement> }): React.JSX.Element {
  return (
    <button type={type} className={`${buttonClasses(variant, size)} ${className}`} {...props} />
  );
}

/** A link that looks like a button: for navigation, never for an action. */
export function ButtonLink({
  href,
  variant,
  size,
  className = "",
  children,
  "aria-label": ariaLabel,
}: StyleProps & {
  href: string;
  className?: string;
  children: ReactNode;
  /** A fuller name when the visible text needs context ("Open the lobby of La Mine"). */
  "aria-label"?: string;
}): React.JSX.Element {
  return (
    <Link
      href={href}
      className={`${buttonClasses(variant, size)} ${className}`}
      aria-label={ariaLabel}
    >
      {children}
    </Link>
  );
}
