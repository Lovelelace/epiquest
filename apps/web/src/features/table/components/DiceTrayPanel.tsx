"use client";

import { useEffect, useId, useRef, useState } from "react";
import { DiceRoller, type DiceRollerProps } from "@/features/dice";
import { buttonClasses } from "@/shared/components";

/**
 * The 3D dice tray, laid over the map like dice rolled on the table. It is not modal: the sidebar
 * stays usable. Focus moves to its title when it opens; Escape or the Close button closes it, and
 * the caller gives focus back to the button that opened it. Escape is listened to on the document:
 * while the dice roll, the roll button is disabled and focus falls back to the page body.
 */
export function DiceTrayPanel({
  roll,
  note,
  onClose,
}: {
  roll: DiceRollerProps["roll"];
  /** Who will see the result, repeated next to the title. */
  note: string;
  onClose: () => void;
}) {
  const titleId = useId();
  const title = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLElement>(null);

  useEffect(() => title.current?.focus(), []);

  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent): void {
      if (event.key !== "Escape") return;
      const focused = document.activeElement;
      const isInTray = focused === document.body || (panel.current?.contains(focused) ?? false);
      if (!isInTray) return;
      event.preventDefault();
      onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <section
      ref={panel}
      aria-labelledby={titleId}
      className="absolute inset-0 z-20 flex flex-col bg-tavern-night text-parchment-50"
    >
      <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-b border-tavern-700 px-4 py-2">
        <h2 id={titleId} ref={title} tabIndex={-1} className="font-display text-lg font-bold">
          Dice tray
        </h2>
        <p className="text-sm text-parchment-300">{note}</p>
        <button
          type="button"
          onClick={onClose}
          className={`ml-auto ${buttonClasses("quiet", "sm")}`}
        >
          Close
        </button>
      </header>
      <div className="min-h-0 flex-1">
        <DiceRoller roll={roll} />
      </div>
    </section>
  );
}

/** Open state of the dice tray; closing it gives focus back to the button that opened it. */
export function useDiceTray() {
  const [isOpen, setIsOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  return {
    isOpen,
    toggleRef,
    toggle: () => setIsOpen((wasOpen) => !wasOpen),
    close: () => {
      setIsOpen(false);
      toggleRef.current?.focus();
    },
  };
}
