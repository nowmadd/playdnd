"use client";

import { useState, useTransition } from "react";
import { attack, manualAttack, saveEffect } from "@/app/campaigns/combatActions";
import { CONDITIONS } from "@/lib/rules/conditions";
import { appRolls, type CombatMode } from "@/lib/vtt/combat";
import { DURATIONS, DURATION_LABELS, type Duration } from "@/lib/vtt/timers";
import type { MapView } from "@/lib/vtt/map";
import { multiattackPlan } from "@/lib/vtt/multiattack";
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

  // Multiattack: how it makes it, and which attack each one is.
  const multi = targeting.kind === "attack" ? targeting.multi : undefined;
  const [way, setWay] = useState(0);
  const [picks, setPicks] = useState<(string | undefined)[]>([]);
  const [heads, setHeads] = useState(5);
  const plan = multi ? multiattackPlan(multi, way, picks, heads) : undefined;
  const planned = plan && "attacks" in plan ? plan.attacks : [];
  const shortName = (n: string) => n.replace(/\s*\(.*\)\s*$/, "");
  // By hand and Map and turns only: Hit or Miss and the dice in chat, nothing applied; a target is optional.
  const manual = !appRolls(mode);
  const oneAttack = (name: string, to: string | undefined) =>
    targeting.kind !== "attack"
      ? Promise.resolve({ ok: false as const, error: "Pick a target." })
      : manual
        ? manualAttack(campaignId, { attacker: targeting.attacker, attack: name, target: to, choice, cover })
        : attack(campaignId, { attacker: targeting.attacker, attack: name, target: to, choice, cover, ignoreRange, use, onHit: riderArg });
  // Each attack in turn at the same target; stops at the first the server refuses.
  const rollAll = async (to = target): Promise<{ ok: true; summary: string } | { ok: false; error: string }> => {
    if (targeting.kind !== "attack") return { ok: false, error: "Pick a target." };
    const done: string[] = [];
    for (const name of multi ? planned : [targeting.attack]) {
      const r = await oneAttack(name, to);
      if (!r.ok) return { ok: false, error: done.length ? `${done.join(" ")} Then: ${r.error}` : r.error };
      done.push(r.summary);
    }
    return { ok: true, summary: done.join(" ") };
  };

  const ready = targeting.kind === "attack" ? !!target && (!multi || planned.length > 0) : targeting.targets.length > 0;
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
          {manual && targeting.kind === "attack" && <div className="text-xs text-muted">The chat says Hit or Miss; change HP yourselves.</div>}
        </div>
        <button onClick={onCancel} className="rounded-md border border-border px-2.5 py-1.5 text-sm hover:border-danger">Cancel</button>
      </div>

      {multi && (
        <div className="flex flex-col gap-1.5">
          {multi.ways.length > 1 && (
            <div className="flex flex-wrap gap-1" role="group" aria-label="How it makes its Multiattack">
              {multi.ways.map((w, i) => (
                <button
                  key={i}
                  className={chip(way === i)}
                  onClick={() => {
                    setWay(i);
                    setPicks([]);
                  }}
                >
                  {w.label}
                </button>
              ))}
            </div>
          )}
          {multi.ways[way]?.perHead && (
            <label className="flex items-center gap-2 text-xs">
              Heads
              <input type="number" min={1} max={12} value={heads} onChange={(e) => setHeads(Math.max(1, Math.min(12, Number(e.target.value) || 1)))} className="w-16 rounded-md border border-border bg-surface px-2 py-1.5 text-sm" />
            </label>
          )}
          <ol className="flex flex-wrap gap-1 text-xs">
            {(multi.ways[way]?.perHead ? Array.from({ length: heads }, () => multi.ways[way].steps[0]) : (multi.ways[way]?.steps ?? [])).map((options, i) => {
              const choices = [...options, ...(multi.swap?.attacks.filter((a) => !options.includes(a)) ?? [])];
              return choices.length > 1 ? (
                <li key={i}>
                  <select
                    aria-label={`Attack ${i + 1}`}
                    value={picks[i] ?? options[0]}
                    onChange={(e) => setPicks((p) => Object.assign([...p], { [i]: e.target.value }))}
                    className="rounded-md border border-border bg-surface px-2 py-1.5"
                  >
                    {choices.map((c) => (
                      <option key={c} value={c}>
                        {i + 1}. {shortName(c)}
                        {options.includes(c) ? "" : " (replaces one)"}
                      </option>
                    ))}
                  </select>
                </li>
              ) : (
                <li key={i} className="rounded-md bg-surface-2/60 px-2 py-1.5">
                  {i + 1}. {shortName(options[0])}
                </li>
              );
            })}
          </ol>
          {plan && "error" in plan && <p className="text-xs text-danger">{plan.error}</p>}
          {multi.ways[way]?.uses.map((u) => (
            <p key={u} className="text-xs text-accent">
              It also uses {u}: roll that from its saving throw effects after these.
            </p>
          ))}
          {multi.notes.map((n) => (
            <p key={n} className="text-xs text-muted">{n}</p>
          ))}
          <p className="text-xs text-muted">All of them go at one target. To split them between creatures, roll its attacks one at a time.</p>
        </div>
      )}

      {manual && targeting.kind === "attack" && !target && (
        <>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Advantage">
            <button className={chip(choice === "advantage")} onClick={() => setChoice(choice === "advantage" ? undefined : "advantage")}>Advantage</button>
            <button className={chip(!choice)} onClick={() => setChoice(undefined)}>Normal</button>
            <button className={chip(choice === "disadvantage")} onClick={() => setChoice(choice === "disadvantage" ? undefined : "disadvantage")}>Disadvantage</button>
          </div>
          <button disabled={pending || (!!multi && !planned.length)} onClick={() => go(() => rollAll(undefined))} className="rounded-md border border-border px-3 py-2 text-sm hover:border-accent disabled:opacity-50">
            No target, just roll
          </button>
        </>
      )}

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
          {!manual && (
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={ignoreRange} onChange={(e) => setIgnoreRange(e.target.checked)} />
              Ignore distance (the map isn&apos;t exact)
            </label>
          )}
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

      {ready && !(manual && targeting.kind === "attack") && (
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

      {isPc && ready && !manual && (
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="What it takes">
          <span className="mr-1 text-xs text-muted">Takes</span>
          <button className={chip(!use)} onClick={() => setUse(undefined)}>
            {targeting.kind === "attack" ? "Attack action" : "Action"}
          </button>
          <button className={chip(use === "bonus")} onClick={() => setUse("bonus")}>Bonus Action</button>
          <button className={chip(use === "reaction")} onClick={() => setUse("reaction")}>Reaction</button>
        </div>
      )}
      {isPc && ready && !manual && <p className="text-xs text-muted">In a fight: off your turn an attack takes your Reaction (Opportunity Attack). Spells always take their casting time.</p>}

      <button
        disabled={!ready || pending}
        className="rounded-md bg-accent px-3 py-2 font-semibold text-background disabled:opacity-50"
        onClick={() =>
          multi || (manual && targeting.kind === "attack")
            ? go(() => rollAll())
            : targeting.kind === "attack"
            ? go(() => attack(campaignId, { attacker: targeting.attacker, attack: targeting.attack, target, choice, cover, ignoreRange, use, onHit: riderArg }))
            : go(() => saveEffect(campaignId, { source: targeting.source, action: targeting.action, custom: targeting.custom, targets: targeting.targets, advantage: advantage.filter((a) => targeting.targets.includes(a)), use, onFail: riderArg }))
        }
      >
        {pending ? "Rolling…" : multi ? (planned.length ? `Roll ${planned.length} attack${planned.length === 1 ? "" : "s"}` : "No attack rolls this way") : targeting.kind === "attack" ? "Roll the attack" : "Roll the saves"}
      </button>
      {error && <p role="alert" className="text-danger">{error}</p>}
    </div>
  );
}
