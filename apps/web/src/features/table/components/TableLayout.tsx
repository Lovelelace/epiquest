"use client";

import { useId, useState, type ReactNode } from "react";
import { SidebarTabs, type SidebarTab } from "./SidebarTabs";
import { buttonClasses } from "@/shared/components";

/**
 * Layout of a game table, shared by the GM and player views: a header strip, an optional tool
 * rail on the left, the map in the middle and a sidebar with tabs on the right. The sidebar can be
 * hidden to give the whole width to the map. Below the `lg` breakpoint, the parts stack and the
 * page scrolls.
 */
export function TableLayout({
  title,
  header,
  tools,
  map,
  overlay,
  tabs,
}: {
  title: string;
  /** Connection status, links and messages shown next to the title. */
  header: ReactNode;
  /** Tool rail (GM view only). */
  tools?: ReactNode;
  map: ReactNode;
  /** Laid over the map, such as the dice tray. */
  overlay?: ReactNode;
  tabs: readonly SidebarTab[];
}) {
  const sidebarId = useId();
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  return (
    <main className="flex flex-col bg-tavern-950 font-body text-parchment-100 lg:h-[calc(100dvh-var(--table-menu-height))]">
      <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-tavern-700 bg-tavern-night px-4 py-2">
        <h1 className="font-display text-lg font-bold text-gold-400">{title}</h1>
        {header}
        {tabs.length === 0 ? null : (
          <button
            type="button"
            aria-expanded={isSidebarOpen}
            aria-controls={sidebarId}
            onClick={() => setIsSidebarOpen((wasOpen) => !wasOpen)}
            className={`ml-auto ${buttonClasses("quiet", "sm")}`}
          >
            {isSidebarOpen ? "Hide the panel" : "Show the panel"}
          </button>
        )}
      </header>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {tools}
        <div className="relative flex min-h-0 min-w-0 flex-1">
          <section
            aria-label="Map"
            className="flex min-h-0 min-w-0 flex-1 items-start justify-center overflow-auto p-4"
          >
            {map}
          </section>
          {overlay}
        </div>
        {tabs.length === 0 ? null : (
          <aside
            id={sidebarId}
            aria-label="Table panel"
            hidden={!isSidebarOpen}
            className="flex min-h-0 flex-col border-tavern-700 bg-tavern-850 text-parchment-100 lg:w-[28rem] lg:shrink-0 lg:border-l"
          >
            <SidebarTabs tabs={tabs} label="Table panel" />
          </aside>
        )}
      </div>
    </main>
  );
}
