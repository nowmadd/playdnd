"use client";

import { useState, useTransition } from "react";
import { attack, saveEffect } from "@/app/campaigns/combatActions";
import { CONDITIONS } from "@/lib/rules/conditions";
import type { CombatMode } from "@/lib/vtt/combat";
import { DURATIONS, DURATION_LABELS, type Duration } from "@/lib/vtt/timers";
import type { MapView } from "@/lib/vtt/map";
import type { Targeting } from "./TokenPanel";

const chip = (on: boolean) => `rounded-md border px-2.5 py-1.5 text-sm ${on ? "border-accent bg-accent text-background" : "border-border hover:border-accent"}`;

/**
 * Shown while picking targets on the map: tap a token to target it, then roll. An attack takes one
 * target; an effect with a saving throw (a breath weapon, Fireball) takes as many as it hits.
 */
export function TargetBar({
  campaignId,
  map,
  mode,
  targeting,
  target,
  onDone,
  onCancel,
  onChanged,
}: {
  campaignId: string;
  map: MapView;
  mode: CombatMode;
  targeting: Targeting;
  /** The attack's target, once tapped. */
  target?: string;
  onDone: (summary: string) => void;
  onCancel: () => void;
  onChanged: () => void;
}) {
  const [choice, setChoice] = useState<"advantage" | "disadvantage">();
  const [cover, setCover] = useState<0 | 2 | 5>(0);
  const [ignoreRange, setIgnoreRange] = useState(false);
  const [advantage, setAdvantage] = useState<string[]>([]);
  // What a character's attack or effect takes in a fight (spells always take their casting time).
  const [use, setUse] = useState<"bonus" | "reaction">();
  // A condition it also gives: on a hit, or to each creature that fails the save.
  const [rider, setRider] = useState<{ condition: string; duration: Duration; repeat: boolean }>({ condition: "", duration: "removed", repeat: false });
  const riderArg = rider.condition ? { condition: rider.condition, duration: rider.duration, ...(targeting.kind === "save" && rider.repeat ? { repeat: true } : {}) } : undefined;
  const actor = map.tokens.find((t) => t.id === (targeting.kind === "attack" ? targeting.attacker : targeting.source));
  const isPc = !!actor?.characterId;
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const name = (id: string) => map.tokens.find((t) => t.id === id)?.name ?? "?";
  const go = (fn: () => Promise<{ ok: true; summary: string } | { ok: false; error: string }>) =>
    start(async () => {
      const r = await fn();
      onChanged();
      if (r.ok) onDone(r.summary);
      else setError(r.error);
    });

  const ready = targeting.kind === "attack" ? !!target : targeting.targets.length > 0;
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-accent bg-surface/95 p-3 text-sm shadow-2xl backdrop-blur">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-semibold">{targeting.label}</div>
          <div className="text-xs text-muted">
            {targeting.kind === "attack"
              ? target
                ? `Target: ${name(target)}. Tap another token to change.`
                : "Tap the creature to attack."
              : targeting.targets.length
                ? `${targeting.targets.length} target${targeting.targets.length > 1 ? "s" : ""}: ${targeting.targets.map(name).join(", ")}`
                : "Tap every creature in the area. Tap again to take one off."}
          </div>
          {mode === "confirm" && <div className="text-xs text-accent">The DM confirms damage before it&apos;s applied.</div>}
        </div>
        <button onClick={onCancel} className="rounded-md border border-border px-2.5 py-1.5 text-sm hover:border-danger">Cancel</button>
      </div>

      {targeting.kind === "attack" && target && (
        <>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Advantage">
            <button className={chip(choice === "advantage")} onClick={() => setChoice(choice === "advantage" ? undefined : "advantage")}>Advantage</button>
            <button className={chip(!choice)} onClick={() => setChoice(undefined)}>Normal</button>
            <button className={chip(choice === "disadvantage")} onClick={() => setChoice(choice === "disadvantage" ? undefined : "disadvantage")}>Disadvantage</button>
          </div>
          <p className="text-xs text-muted">Conditions, Prone, long range and nearby enemies are counted for you; pick Advantage here only for anything else (hidden, Help, a feature).</p>
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Cover">
            <span className="mr-1 text-xs text-muted">Cover</span>
            {([0, 2, 5] as const).map((c) => (
              <button key={c} className={chip(cover === c)} onClick={() => setCover(c)}>
                {c === 0 ? "None" : c === 2 ? "Half +2" : "¾ +5"}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={ignoreRange} onChange={(e) => setIgnoreRange(e.target.checked)} />
            Ignore distance (the map isn&apos;t exact)
          </label>
        </>
      )}

      {targeting.kind === "save" && targeting.targets.length > 0 && (
        <div className="flex flex-wrap gap-1">
          <span className="mr-1 self-center text-xs text-muted">Advantage on the save:</span>
          {targeting.targets.map((id) => (
            <button key={id} className={chip(advantage.includes(id))} onClick={() => setAdvantage((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]))}>
              {name(id)}
            </button>
          ))}
        </div>
      )}

      {ready && (
        <div className="flex flex-wrap items-center gap-1 text-xs">
          <span className="text-muted">{targeting.kind === "attack" ? "On a hit, also" : "On a failed save, also"}</span>
          <select aria-label="Condition it also gives" value={rider.condition} onChange={(e) => setRider({ ...rider, condition: e.target.value })} className="rounded-md border border-border bg-surface px-2 py-1.5">
            <option value="">no condition</option>
            {CONDITIONS.filter((c) => c.id !== "exhaustion").map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {rider.condition && (
            <select aria-label="How long it lasts" value={rider.duration} onChange={(e) => setRider({ ...rider, duration: e.target.value as Duration })} className="rounded-md border border-border bg-surface px-2 py-1.5">
              {DURATIONS.map((d) => (
                <option key={d} value={d}>
                  {DURATION_LABELS[d]}
                </option>
              ))}
            </select>
          )}
          {rider.condition && targeting.kind === "save" && (
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={rider.repeat} onChange={(e) => setRider({ ...rider, repeat: e.target.checked })} />
              repeats the save at the end of each of its turns
            </label>
          )}
        </div>
      )}

      {isPc && ready && (
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="What it takes">
          <span className="mr-1 text-xs text-muted">Takes</span>
          <button className={chip(!use)} onClick={() => setUse(undefined)}>
            {targeting.kind === "attack" ? "Attack action" : "Action"}
          </button>
          <button className={chip(use === "bonus")} onClick={() => setUse("bonus")}>Bonus Action</button>
          <button className={chip(use === "reaction")} onClick={() => setUse("reaction")}>Reaction</button>
        </div>
      )}
      {isPc && ready && <p className="text-xs text-muted">In a fight: off your turn an attack takes your Reaction (Opportunity Attack). Spells always take their casting time.</p>}

      <button
        disabled={!ready || pending}
        className="rounded-md bg-accent px-3 py-2 font-semibold text-background disabled:opacity-50"
        onClick={() =>
          targeting.kind === "attack"
            ? go(() => attack(campaignId, { attacker: targeting.attacker, attack: targeting.attack, target, choice, cover, ignoreRange, use, onHit: riderArg }))
            : go(() => saveEffect(campaignId, { source: targeting.source, action: targeting.action, custom: targeting.custom, targets: targeting.targets, advantage: advantage.filter((a) => targeting.targets.includes(a)), use, onFail: riderArg }))
        }
      >
        {pending ? "Rolling…" : targeting.kind === "attack" ? "Roll the attack" : "Roll the saves"}
      </button>
      {error && <p role="alert" className="text-danger">{error}</p>}
    </div>
  );
}
