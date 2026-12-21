"use client";

import { useState } from "react";

export interface SheetTab {
  id: string;
  label: string;
  content: React.ReactNode;
}

/** Segmented switcher between the sheet's pages. Stays at the top of the screen while you scroll a page. */
export function SheetTabs({ tabs }: { tabs: SheetTab[] }) {
  const [active, setActive] = useState(tabs[0]?.id);
  const current = tabs.find((t) => t.id === active) ?? tabs[0];
  return (
    <div className="flex flex-col gap-4">
      <div className="sticky top-0 z-20 -mx-4 bg-background/85 px-4 py-2 backdrop-blur">
        <div role="tablist" className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-surface p-1 [scrollbar-width:none]">
          {tabs.map((t) => {
            const selected = t.id === current?.id;
            return (
              <button
                key={t.id}
                role="tab"
                type="button"
                id={`tab-${t.id}`}
                aria-selected={selected}
                aria-controls={`panel-${t.id}`}
                onClick={() => setActive(t.id)}
                className={`flex-1 shrink-0 whitespace-nowrap rounded-lg px-4 py-2 text-sm transition-colors ${
                  selected ? "bg-surface-2 font-semibold text-foreground shadow-sm ring-1 ring-border" : "text-muted hover:text-foreground"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>
      <div role="tabpanel" id={`panel-${current?.id}`} aria-labelledby={`tab-${current?.id}`}>
        {current?.content}
      </div>
    </div>
  );
}
