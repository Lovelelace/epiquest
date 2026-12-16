"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export interface SidebarTab {
  id: string;
  label: string;
  content: ReactNode;
}

/**
 * Tabs of the table sidebar, following the WAI-ARIA tabs pattern: arrow keys, Home and End move
 * between tabs, Tab goes into the panel. Hidden panels stay mounted, so a form being filled in or
 * the dice tray keep their state when the GM switches tabs.
 */
export function SidebarTabs({ tabs, label }: { tabs: readonly SidebarTab[]; label: string }) {
  const baseId = useId();
  const [selectedId, setSelectedId] = useState(tabs[0]?.id ?? "");
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  // The tabs can arrive after the first render (table still loading): fall back to the first one.
  const currentId = tabs.some((tab) => tab.id === selectedId) ? selectedId : (tabs[0]?.id ?? "");

  function select(index: number): void {
    const tab = tabs[(index + tabs.length) % tabs.length];
    if (tab === undefined) return;
    setSelectedId(tab.id);
    buttons.current.get(tab.id)?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    const index = tabs.findIndex((tab) => tab.id === currentId);
    const target = {
      ArrowRight: index + 1,
      ArrowDown: index + 1,
      ArrowLeft: index - 1,
      ArrowUp: index - 1,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    select(target);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="flex shrink-0 overflow-x-auto border-b border-tavern-700 bg-tavern-900"
      >
        {tabs.map((tab) => {
          const isSelected = tab.id === currentId;
          return (
            <button
              key={tab.id}
              ref={(element) => {
                if (element === null) buttons.current.delete(tab.id);
                else buttons.current.set(tab.id, element);
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${tab.id}`}
              aria-selected={isSelected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setSelectedId(tab.id)}
              className={`min-h-11 flex-1 border-b-4 px-2 text-sm font-semibold whitespace-nowrap ${
                isSelected
                  ? "border-gold-400 bg-tavern-850 text-gold-300"
                  : "border-transparent text-parchment-300 hover:bg-tavern-800 hover:text-parchment-100"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${baseId}-panel-${tab.id}`}
          aria-labelledby={`${baseId}-tab-${tab.id}`}
          hidden={tab.id !== currentId}
          tabIndex={0}
          className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4"
        >
          {tab.content}
        </div>
      ))}
    </div>
  );
}
