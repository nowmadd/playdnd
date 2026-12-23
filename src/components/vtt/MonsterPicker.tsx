"use client";

import { useEffect, useState, useTransition } from "react";
import { addMonsters } from "@/app/campaigns/combatActions";
import { inputBase, inputClass } from "@/components/wizard/ui";
import type { Monster } from "@/lib/rules/monstersSrd";
import { loadMonsters } from "./useMonster";

const CRS = [
  { label: "Any CR", min: 0, max: 99 },
  { label: "CR 0–1", min: 0, max: 1 },
  { label: "CR 2–4", min: 2, max: 4 },
  { label: "CR 5–10", min: 5, max: 10 },
  { label: "CR 11+", min: 11, max: 99 },
];

/** The DM adds SRD monsters to the map: they come with HP, AC and their attacks. */
export function MonsterPicker({ campaignId, mapId, center, onChanged }: { campaignId: string; mapId: string; center?: () => { x: number; y: number } | undefined; onChanged: () => void }) {
  const [all, setAll] = useState<Monster[]>();
  const [query, setQuery] = useState("");
  const [cr, setCr] = useState(0);
  const [picked, setPicked] = useState<Monster>();
  const [count, setCount] = useState(1);
  const [hidden, setHidden] = useState(false);
  const [rollHp, setRollHp] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  const [pending, start] = useTransition();

  useEffect(() => {
    let live = true;
    void loadMonsters().then((m) => live && setAll(m.MONSTERS));
    return () => {
      live = false;
    };
  }, []);

  const range = CRS[cr];
  const q = query.trim().toLowerCase();
  const list = (all ?? []).filter((m) => m.cr >= range.min && m.cr <= range.max && (!q || m.name.toLowerCase().includes(q) || m.type.toLowerCase().includes(q))).slice(0, 60);

  return (
    <section className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-3 text-sm">
      <h2 className="font-display text-lg font-semibold">Monsters</h2>
      {/* The search box gets the full width; the Challenge Rating filter sits under it. */}
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search (goblin, dragon, undead)" aria-label="Search monsters" className={`${inputClass} py-2 text-base`} />
      <div className="flex items-center gap-2 text-xs text-muted">
        <span>Challenge Rating</span>
        <select value={cr} onChange={(e) => setCr(Number(e.target.value))} aria-label="Challenge Rating" className={`${inputBase} w-auto py-1 text-sm`}>
          {CRS.map((c, i) => (
            <option key={c.label} value={i}>{c.label}</option>
          ))}
        </select>
        {all && <span className="ml-auto">{list.length} found</span>}
      </div>
      {!all ? (
        <p className="text-muted">Loading monsters…</p>
      ) : (
        <ul className="flex max-h-[45dvh] min-h-40 flex-col overflow-y-auto rounded-lg border border-border">
          {list.map((m) => (
            <li key={m.id}>
              <button onClick={() => setPicked(m)} aria-pressed={picked?.id === m.id} className={`flex w-full items-baseline justify-between gap-2 px-2 py-2 text-left hover:bg-surface-2 ${picked?.id === m.id ? "bg-accent/15" : ""}`}>
                <span className="truncate">{m.name}</span>
                <span className="shrink-0 text-xs text-muted">CR {m.crLabel} · AC {m.ac} · {m.hp} HP</span>
              </button>
            </li>
          ))}
          {!list.length && <li className="p-2 text-muted">No monster matches.</li>}
        </ul>
      )}
      {picked && (
        <div className="flex flex-col gap-2 rounded-lg border border-border p-2">
          <div>
            <span className="font-semibold">{picked.name}</span>
            <span className="text-xs text-muted"> · {picked.size} {picked.type} · {picked.hpDice} HP</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1">
              How many
              <input type="number" min={1} max={20} value={count} onChange={(e) => setCount(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} className={`${inputBase} w-16 px-2 py-1`} />
            </label>
            <label className="flex items-center gap-1 text-xs">
              <input type="checkbox" checked={rollHp} onChange={(e) => setRollHp(e.target.checked)} /> Roll HP ({picked.hpDice})
            </label>
            <label className="flex items-center gap-1 text-xs">
              <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} /> Hidden
            </label>
          </div>
          <button
            disabled={pending}
            className="self-start rounded-md bg-accent px-3 py-1.5 font-semibold text-background disabled:opacity-50"
            onClick={() =>
              start(async () => {
                const r = await addMonsters(campaignId, { mapId, monsterId: picked.id, count, hidden, rollHp, near: center?.() });
                setMessage(r.ok ? { ok: true, text: `Added ${r.added} ${picked.name}${r.added > 1 ? "s" : ""}.` } : { ok: false, text: r.error });
                onChanged();
              })
            }
          >
            Add to the map
          </button>
        </div>
      )}
      {message && <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-success" : "text-danger"}>{message.text}</p>}
      <p className="text-[10px] text-muted">Monsters from the SRD 5.2 (CC-BY-4.0). They go in the middle of your view.</p>
    </section>
  );
}
