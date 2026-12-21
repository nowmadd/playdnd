"use client";

import { useState } from "react";
import { subclassOf, type EffectiveInput } from "@/lib/character/advancement";
import { spend } from "@/lib/character/play";
import type { DerivedStats } from "@/lib/character/rules";
import { rollSurge, surgeRow, type SurgeResult } from "@/lib/character/wildMagic";
import { usePlay } from "../play/PlayContext";

const btn = "rounded-md border border-border bg-surface-2 px-2 py-1 text-xs font-semibold hover:border-muted disabled:opacity-40";
const d = (sides: number) => 1 + Math.floor(Math.random() * sides);

/**
 * Wild Magic Sorcery: after casting a Sorcerer spell with a slot, roll for a surge (once per turn). With
 * Tides of Chaos spent the surge is automatic and Tides of Chaos comes back. The result names the row of the
 * Wild Magic Surge table to read in the Player's Handbook.
 */
export function WildMagicSurge({ sorcerer, level, s }: { sorcerer: EffectiveInput; level: number; s: DerivedStats }) {
  const { play, editable, update } = usePlay();
  const [result, setResult] = useState<SurgeResult>();
  if (subclassOf(sorcerer) !== "wild-magic" || level < 3) return null;
  const tides = s.resources.find((r) => r.name.startsWith("Tides of Chaos"));
  const tidesSpent = !!tides && (play.used[tides.name] ?? 0) >= (tides.uses ?? 1);
  const controlled = level >= 14;

  const cast = () => {
    const r = rollSurge(d, { tidesSpent, controlled });
    setResult(r);
    // A surge from Tides of Chaos lets you use it again.
    if (r.cause === "tides" && tides) update((p) => spend(p, tides.name, tides.uses ?? 1, -(tides.uses ?? 1)));
  };

  return (
    <section className="flex flex-col gap-2 rounded-xl border border-border bg-surface-2/40 p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-semibold">Wild Magic Surge</h4>
        {editable && <button type="button" className={btn} onClick={cast}>I cast a Sorcerer spell with a slot</button>}
      </div>
      <p className="text-xs text-muted">
        Once per turn, right after the spell: roll a d20, and on a 20 roll on the Wild Magic Surge table{controlled ? " (Controlled Chaos: twice, use either)" : ""}.
        {tidesSpent ? " Tides of Chaos is spent, so this surge is automatic and gives it back." : ""}
        {level >= 18 ? " Tamed Surge: once per Long Rest you can choose an effect instead (not the last row)." : ""}
      </p>
      {result && (
        <p aria-live="polite" className="rounded-lg bg-surface px-3 py-2">
          {result.d20 !== undefined && <>d20: <b>{result.d20}</b>. </>}
          {result.d100.length ? (
            <>
              {result.cause === "tides" ? "Tides of Chaos surge! " : "Surge! "}
              d100: {result.d100.map((n, i) => <span key={i}>{i ? " or " : ""}<b>{String(n % 100).padStart(2, "0")}</b> (row {surgeRow(n)})</span>)}
              . Read that row of the Wild Magic Surge table in your Player&apos;s Handbook.
            </>
          ) : (
            "No surge."
          )}
        </p>
      )}
    </section>
  );
}
