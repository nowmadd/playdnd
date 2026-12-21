"use client";

import { useEffect, useRef, useState } from "react";
import { getSpell } from "@/lib/rules";
import { loadSpellDetails, type SpellBlock } from "@/lib/rules/spellDetails";
import { upcast } from "@/lib/rules/upcast";

type Loaded = Awaited<ReturnType<typeof loadSpellDetails>>;

/** A button that opens a spell's full rules. Without `children` it's a small "Details" link. */
export function SpellInfo({ id, className, children }: { id: string; className?: string; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const spell = getSpell(id);
  if (!spell) return null;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={children ? undefined : `${spell.name}: full rules`}
        onClick={() => setOpen(true)}
        className={className ?? "text-xs font-semibold text-accent hover:underline"}
      >
        {children ?? "Details"}
      </button>
      {open && <SpellDialog id={id} onClose={() => setOpen(false)} />}
    </>
  );
}

function SpellDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [loaded, setLoaded] = useState<Loaded | "error">();
  const spell = getSpell(id)!;

  useEffect(() => {
    let live = true;
    dialog.current?.showModal();
    loadSpellDetails().then(
      (d) => live && setLoaded(d),
      () => live && setLoaded("error"),
    );
    return () => {
      live = false;
    };
  }, []);

  const info = loaded && loaded !== "error" ? loaded.details[id] : undefined;
  const castingTime = (info?.castingTime ?? spell.castingTime) + (spell.ritual ? " or Ritual" : "");
  const facts: [string, string][] = [
    ["Casting time", castingTime],
    ["Range", spell.range],
    ["Components", spell.components + (info?.material ? ` (${info.material})` : "")],
    ["Duration", spell.concentration ? `Concentration, up to ${spell.duration}` : spell.duration],
    ["Classes", spell.classes.join(", ")],
  ];

  return (
    <dialog
      ref={dialog}
      aria-label={spell.name}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-xl border border-border bg-surface p-0 text-left text-sm font-normal text-foreground backdrop:bg-black/70"
    >
      <div className="sticky top-0 flex items-start justify-between gap-3 border-b border-border bg-surface px-4 py-3">
        <div>
          <h3 className="font-display text-lg font-semibold">{spell.name}</h3>
          <p className="text-xs italic text-muted">{spell.level ? `Level ${spell.level} ${spell.school}` : `${spell.school} cantrip`}</p>
        </div>
        <button type="button" onClick={() => dialog.current?.close()} className="text-2xl leading-none text-muted hover:text-foreground" aria-label="Close">×</button>
      </div>
      <div className="flex flex-col gap-3 p-4 leading-relaxed">
        <dl className="grid gap-x-4 gap-y-2 rounded-lg border border-border bg-surface-2/40 p-3 sm:grid-cols-2">
          {facts.map(([term, value]) => (
            <div key={term} className={value.length > 40 ? "sm:col-span-2" : undefined}>
              <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted">{term}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {info ? (
          <>
            {info.text.map((b, i) => <Block key={i} block={b} />)}
            {info.higher && (
              <p className="rounded-lg border border-accent/40 bg-accent/10 px-3 py-2">
                <span className="font-semibold">{spell.level ? "With a higher-level slot: " : "At higher levels: "}</span>
                {info.higher}
              </p>
            )}
            {info.higher && spell.level > 0 && spell.level < 9 && upcast(spell.level, info, spell.level + 1) && (
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 rounded-lg border border-border px-3 py-2 text-xs">
                {Array.from({ length: 9 - spell.level }, (_, i) => spell.level + 1 + i).map((slot) => (
                  <div key={slot} className="contents">
                    <dt className="font-semibold text-muted">Level {slot} slot</dt>
                    <dd>{upcast(spell.level, info, slot)}</dd>
                  </div>
                ))}
              </dl>
            )}
            <p className="border-t border-border pt-2 text-xs text-muted">
              {(loaded as Loaded).fromSrd(id) ? "Text from the System Reference Document 5.2 (CC-BY-4.0)." : "Summarized in our own words. Your Player's Handbook has the exact text."}
            </p>
          </>
        ) : (
          <>
            <p>{spell.summary}</p>
            <p className="text-xs text-muted">{loaded === "error" ? "Couldn't load the full rules. Check your connection and open the spell again." : "Loading the full rules…"}</p>
          </>
        )}
      </div>
    </dialog>
  );
}

function Block({ block }: { block: SpellBlock }) {
  if (typeof block === "string") {
    const lead = block.match(/^\*\*(.+?)\*\* ?/);
    return (
      <p className={block.startsWith("• ") ? "pl-3" : undefined}>
        {lead && <span className="font-semibold">{lead[1]} </span>}
        {lead ? block.slice(lead[0].length) : block}
      </p>
    );
  }
  const [head, ...rows] = block.rows;
  return (
    <div className="overflow-x-auto">
      {block.title && <div className="mb-1 font-semibold">{block.title}</div>}
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr>{head.map((c, i) => <th key={i} className="border-b border-border px-2 py-1 text-left font-semibold text-muted">{c}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => <tr key={i} className="border-b border-border/50 last:border-0">{r.map((c, j) => <td key={j} className="px-2 py-1 align-top">{c}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}
