"use client";

import { useId } from "react";
import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

const CONTROL =
  "w-full rounded-lg border bg-tavern-900 px-3 py-2.5 font-body text-parchment-100 placeholder:text-parchment-400/70 focus-visible:border-gold-400 disabled:opacity-60";

/**
 * Classes of a compact field, for dense panels (the game table) where a label sits beside or
 * above a small input: the same colors as the fields above.
 */
export const controlClasses =
  "rounded-md border border-tavern-600 bg-tavern-900 px-2 py-1 font-body text-parchment-100 placeholder:text-parchment-400/70 focus-visible:border-gold-400 disabled:opacity-60";

interface FieldText {
  label: ReactNode;
  /** Help under the field, read with it by screen readers. */
  hint?: ReactNode;
  /** Message of the field in error, read with it and marked `aria-invalid`. */
  error?: string | undefined;
}

/** Label, control, hint and error, linked together (A11Y). */
function Field({
  id,
  label,
  hint,
  error,
  children,
}: FieldText & { id: string; children: ReactNode }): React.JSX.Element {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="font-semibold text-parchment-200">
        {label}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-parchment-400">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm font-medium text-danger-300">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function described(id: string, { hint, error }: FieldText) {
  const ids = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ");
  return {
    "aria-describedby": ids || undefined,
    "aria-invalid": error ? true : undefined,
    className: `${CONTROL} ${error ? "border-danger-600" : "border-tavern-600"}`,
  };
}

export function TextField({
  label,
  hint,
  error,
  ...props
}: FieldText & InputHTMLAttributes<HTMLInputElement>): React.JSX.Element {
  const id = useId();
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <input id={id} {...props} {...described(id, { label, hint, error })} />
    </Field>
  );
}

export function TextAreaField({
  label,
  hint,
  error,
  ...props
}: FieldText & TextareaHTMLAttributes<HTMLTextAreaElement>): React.JSX.Element {
  const id = useId();
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <textarea
        id={id}
        rows={3}
        {...props}
        {...described(id, { label, hint, error })}
        style={{ resize: "vertical" }}
      />
    </Field>
  );
}

export function SelectField({
  label,
  hint,
  error,
  children,
  className = "max-w-40",
  ...props
}: FieldText & SelectHTMLAttributes<HTMLSelectElement>): React.JSX.Element {
  const id = useId();
  const control = described(id, { label, hint, error });
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <select id={id} {...props} {...control} className={`${control.className} ${className}`}>
        {children}
      </select>
    </Field>
  );
}

export function CheckboxField({
  label,
  hint,
  ...props
}: Omit<FieldText, "error"> & Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <input
        id={id}
        type="checkbox"
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="mt-1 size-5 shrink-0 accent-gold-400"
        {...props}
      />
      <div>
        <label htmlFor={id} className="font-semibold text-parchment-200">
          {label}
        </label>
        {hint ? (
          <p id={`${id}-hint`} className="text-sm text-parchment-400">
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  );
}
