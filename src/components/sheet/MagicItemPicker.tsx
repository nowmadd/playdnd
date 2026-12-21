"use client";

import { useEffect, useState } from "react";
import type { MagicItem } from "@/lib/rules/magicItemsSrd";

const field = "rounded-md border border-border bg-surface-2 px-2 py-1.5 text-sm";

/**
 * Search the SRD's magic items and pick one; its rules text is shown before adding. The list is large,
 * so it loads only when this opens.
 */
export function MagicItemPicker({ onPick }: { onPick: (item: MagicItem) => void }) {
  const [items, setItems] = useState<MagicItem[] | "error">();
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<MagicItem>();
  useEffect(() => {
    let live = true;
    import("@/lib/rules/magicItemsSrd").then(
      (m) => live && setItems(m.MAGIC_ITEMS),
      () => live && setItems("error"),
    );
    return () => {
      live = false;
    };
  }, []);
  if (items === "error") return <p className="text-xs text-danger">Couldn&apos;t load the magic items. Check your connection.</p>;
  if (!items) return <p className="text-xs text-muted">Loading magic items…</p>;
  const q = query.trim().toLowerCase();
  const shown = q ? items.filter((i) => i.name.toLowerCase().includes(q) || i.category.toLowerCase().includes(q) || i.rarity.toLowerCase().includes(q)).slice(0, 30) : [];
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border p-2">
      <input type="search" className={field} placeholder={`Search ${items.length} magic items (name, Ring, Rare…)`} aria-label="Search magic items" value={query} onChange={(e) => { setQuery(e.target.value); setChosen(undefined); }} />
      {shown.length > 0 && !chosen && (
        <ul className="flex max-h-48 flex-col overflow-y-auto text-sm">
          {shown.map((i) => (
            <li key={i.id}>
              <button type="button" className="w-full rounded px-2 py-1 text-left hover:bg-surface-2" onClick={() => setChosen(i)}>
                {i.name} <span className="text-xs text-muted">· {i.category}, {i.rarity}{i.attune ? ", Attunement" : ""}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {chosen && (
        <div className="flex flex-col gap-1.5 text-xs">
          <div className="font-semibold">{chosen.name} <span className="font-normal text-muted">· {chosen.category}{chosen.kind ? ` (${chosen.kind})` : ""}, {chosen.rarity}{chosen.attune ? `, requires Attunement${typeof chosen.attune === "string" ? ` ${chosen.attune}` : ""}` : ""}</span></div>
          <div className="max-h-40 overflow-y-auto text-muted">{chosen.text.map((t, i) => <p key={i} className="mb-1">{t}</p>)}</div>
          <p className="text-[11px] text-muted">From the System Reference Document 5.2 (CC-BY-4.0).</p>
          <button type="button" className="self-start rounded-md border border-border px-2 py-1 font-semibold uppercase tracking-wider hover:border-accent" onClick={() => onPick(chosen)}>
            Use this item
          </button>
        </div>
      )}
    </div>
  );
}
