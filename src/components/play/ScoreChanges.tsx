"use client";

import { useState } from "react";
import type { PlayState } from "@/lib/character/play";
import { ABILITIES, ABILITY_NAMES, type Ability } from "@/lib/rules";
import { usePlay } from "./PlayContext";

const input = "h-7 w-14 rounded-md border border-border bg-background/60 text-center text-sm";

/**
 * Ability scores changed by an effect during play: a drain or boost (a Shadow's touch takes Strength) or
 * a score set to a value (a Potion of Giant Strength). Every number on the sheet follows the new score.
 */
export function ScoreChanges() {
  const { play, editable, update } = usePlay();
  const [open, setOpen] = useState(false);
  const scores = play.scores ?? {};
  const active = ABILITIES.filter((a) => scores.change?.[a] || scores.set?.[a]);
  if (!editable && !active.length) return null;

  const set = (kind: "change" | "set", a: Ability, value: string) =>
    update((p): PlayState => {
      const now = { ...p.scores?.[kind] };
      const n = Math.trunc(Number(value) || 0);
      if (n) now[a] = n;
      else delete now[a];
      const next = { ...p.scores, [kind]: Object.keys(now).length ? now : undefined };
      return { ...p, scores: next.change || next.set ? next : undefined };
    });

  return (
    <div className="rounded-xl border border-border bg-surface p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">Changed scores</span>
        {active.length ? (
          <span className="text-xs text-muted">
            {active.map((a) => `${ABILITY_NAMES[a]} ${scores.set?.[a] ? `set to ${scores.set[a]}` : ""}${scores.change?.[a] ? ` ${scores.change[a]! > 0 ? "+" : ""}${scores.change[a]}` : ""}`).join(" · ")}
          </span>
        ) : (
          <span className="text-xs text-muted">None</span>
        )}
        {editable && (
          <button type="button" className="ml-auto text-xs text-muted underline-offset-2 hover:text-foreground hover:underline" onClick={() => setOpen(!open)}>
            {open ? "Done" : "Change"}
          </button>
        )}
      </div>
      {open && editable && (
        <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
          <p className="text-xs text-muted sm:col-span-2">
            Add or take away (a drain, a curse), or set a score (a potion or item that sets it; it only counts if higher). Clear them when the effect ends. A score of 0 usually means the creature dies or is helpless: ask your DM.
          </p>
          {ABILITIES.map((a) => (
            <div key={a} className="flex items-center gap-2 text-xs">
              <span className="w-24">{ABILITY_NAMES[a]}</span>
              <input type="number" aria-label={`${ABILITY_NAMES[a]} change`} placeholder="±0" defaultValue={scores.change?.[a] ?? ""} onBlur={(e) => set("change", a, e.target.value)} className={input} />
              <input type="number" aria-label={`${ABILITY_NAMES[a]} set to`} placeholder="set" min={1} max={30} defaultValue={scores.set?.[a] ?? ""} onBlur={(e) => set("set", a, e.target.value)} className={input} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
