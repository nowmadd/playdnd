"use client";

import { useState } from "react";
import { getSpell, type Spell } from "@/lib/rules";
import { SpellPicker } from "../wizard/steps";

const select = "rounded-md border border-border bg-surface-2 px-2 py-1.5 text-sm";

/** A spell picker with a search box and a level filter, for long lists. */
export function FilteredPicker({ spells: offered, value, count, onChange }: { spells: Spell[]; value: string[]; count: number; onChange: (ids: string[]) => void }) {
  // Picks always stay visible (so they can be unpicked), and each spell appears once.
  const spells = [...new Map([...value.flatMap((id) => getSpell(id) ?? []), ...offered].map((s) => [s.id, s])).values()];
  const [query, setQuery] = useState("");
  const [lvl, setLvl] = useState(-1);
  const levels = [...new Set(spells.map((s) => s.level))].sort((a, b) => a - b);
  const q = query.trim().toLowerCase();
  const shown = spells
    .filter((s) => value.includes(s.id) || ((lvl < 0 || s.level === lvl) && (!q || s.name.toLowerCase().includes(q) || s.school.toLowerCase().includes(q))))
    .sort((a, b) => Number(value.includes(b.id)) - Number(value.includes(a.id)) || b.level - a.level || a.name.localeCompare(b.name));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <input type="search" placeholder="Search spells or schools" value={query} onChange={(e) => setQuery(e.target.value)} className={`${select} min-w-0 flex-1`} />
        {levels.length > 1 && (
          <select aria-label="Spell level" value={lvl} onChange={(e) => setLvl(Number(e.target.value))} className={select}>
            <option value={-1}>All levels</option>
            {levels.map((l) => <option key={l} value={l}>{l ? `Level ${l}` : "Cantrips"}</option>)}
          </select>
        )}
      </div>
      {shown.length ? <SpellPicker spells={shown} value={value} count={count} onChange={onChange} /> : <p className="text-sm text-muted">No spells match.</p>}
    </div>
  );
}
