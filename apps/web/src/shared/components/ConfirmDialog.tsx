"use client";

import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import { Button } from "./Button";

/**
 * Confirmation of an action that cannot be undone, in a modal `<dialog>`: the rest of the page
 * is inert, focus starts on Cancel, Escape cancels.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  tone = "danger",
  isBusy = false,
  error,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  tone?: "danger" | "primary";
  isBusy?: boolean;
  /** Shown in the dialog when the action failed. */
  error?: string | undefined;
  onConfirm: () => void;
  onCancel: () => void;
}): React.JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      // Environments without the modal API (older test DOMs) still show the dialog.
      if (typeof element.showModal === "function") element.showModal();
      else element.setAttribute("open", "");
      cancel.current?.focus();
    } else if (!open && element.open) {
      if (typeof element.close === "function") element.close();
      else element.removeAttribute("open");
    }
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        if (!isBusy) onCancel();
      }}
      className="m-auto w-[min(100%-2rem,30rem)] rounded-2xl border border-gold-700 bg-linear-to-b from-tavern-700 to-tavern-850 p-6 font-body text-parchment-100 shadow-[0_24px_60px_rgb(0_0_0/0.6)] backdrop:bg-black/70"
    >
      <h2 id={titleId} className="font-display text-xl font-bold text-parchment-50">
        {title}
      </h2>
      <div id={descriptionId} className="mt-3 leading-relaxed text-parchment-300">
        {children}
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-sm font-medium text-danger-300">
          {error}
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button ref={cancel} variant="quiet" onClick={onCancel} disabled={isBusy}>
          Cancel
        </Button>
        <Button variant={tone} onClick={onConfirm} disabled={isBusy}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
