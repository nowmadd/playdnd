"use client";

import { useRef, useState } from "react";
import {
  canRest,
  changeMaxHp,
  currentHp,
  deathSave,
  endure,
  heal,
  hitDieHealing,
  lockedExhaustion,
  longRest,
  revive,
  setExhaustion,
  setTempHp,
  shortRest,
  slotKey,
  spend,
  spendSlot,
  stabilize,
  reduceDamage,
  takeDamage,
  toggleCondition,
  usesLeft,
  type PlayEffects,
} from "@/lib/character/play";
import type { Resource } from "@/lib/character/rules";
import { DAMAGE_TYPES, adjustDamage, defenseAgainst, type DamageDefense } from "@/lib/character/hazards";
import { formatModifier } from "@/lib/character/scores";
import { CONDITIONS, getCondition, type ConditionId } from "@/lib/rules/conditions";
import { rollDie, usePlay } from "./PlayContext";
import { rollD20, useLucky } from "./Turn";

const btn = "rounded-md border border-border px-2 py-1 text-xs font-semibold uppercase tracking-wider hover:border-accent disabled:opacity-40 disabled:hover:border-border";
const label = "text-[10px] font-semibold uppercase tracking-wider text-muted";

/** RPG-style HP bar with Heal / Damage / Temp HP controls; Death Saving Throws at 0 HP. */
export function HitPoints({
  maxHp,
  defenses = [],
  resistAll = false,
  reduction,
  resources = [],
  rerollOnes = false,
}: {
  maxHp: number;
  defenses?: string[];
  resistAll?: boolean;
  /** Heavy Armor Master: damage from attacks reduced before Resistance. */
  reduction?: { amount: number; types: string[]; source: string };
  resources?: Resource[];
  /** Halfling Luck on Death Saving Throws. */
  rerollOnes?: boolean;
}) {
  const { play, editable, update } = usePlay();
  const [amount, setAmount] = useState("");
  const [critical, setCritical] = useState(false);
  const [editingTemp, setEditingTemp] = useState(false);
  const [type, setType] = useState("");
  const [extra, setExtra] = useState<DamageDefense>();
  const [fromAttack, setFromAttack] = useState(true);
  const hp = currentHp(play, maxHp);
  const n = Math.max(0, Math.floor(Number(amount) || 0));
  // The sheet's own defenses against this damage type, and what the player adds (a potion, a rage, a spell).
  const known = [...(resistAll ? ["resistance" as const] : []), ...defenseAgainst(defenses, type)];
  const reduces = !!reduction && reduction.types.includes(type);
  const taken = adjustDamage(reduces && fromAttack ? reduceDamage(n, type, reduction) : n, [...known, ...(extra ? [extra] : [])]);
  const apply = (kind: "heal" | "damage") => {
    if (!n) return;
    update((p) => (kind === "heal" ? heal(p, n, maxHp) : takeDamage(p, taken, maxHp, critical)));
    setAmount("");
    setCritical(false);
    setType("");
    setExtra(undefined);
  };
  const action = "h-8 rounded-lg px-3 text-xs font-bold uppercase tracking-wider disabled:opacity-40";

  return (
    <div className="flex flex-col gap-2">
      {play.dead ? <DeadState /> : hp === 0 ? <DeathSaves maxHp={maxHp} advantage={defenses.some((d) => d.startsWith("Advantage on Death Saving Throws"))} resources={resources} rerollOnes={rerollOnes} /> : <HpBar hp={hp} maxHp={maxHp} temp={play.tempHp} />}

      {editable && !play.dead && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => apply("damage")} disabled={!n} className={`${action} bg-danger/15 text-danger ring-1 ring-danger/40 hover:bg-danger/25`}>
            Damage
          </button>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={amount}
            placeholder="0"
            onChange={(e) => setAmount(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && apply("damage")}
            aria-label="Amount of healing or damage"
            className="h-8 w-16 rounded-lg border border-border bg-background/60 text-center text-sm [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
          />
          <button type="button" onClick={() => apply("heal")} disabled={!n} className={`${action} bg-success/15 text-success ring-1 ring-success/40 hover:bg-success/25`}>
            Heal
          </button>
          {hp === 0 && (
            <label className="flex items-center gap-1 text-xs text-muted">
              <input type="checkbox" checked={critical} onChange={(e) => setCritical(e.target.checked)} /> Critical hit
            </label>
          )}
          <span className="ml-auto">
            {editingTemp ? (
              <input
                type="number"
                min={0}
                autoFocus
                defaultValue={play.tempHp || ""}
                aria-label="Temporary Hit Points"
                onBlur={(e) => { update((p) => setTempHp(p, Number(e.target.value) || 0)); setEditingTemp(false); }}
                onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                className="h-8 w-16 rounded-lg border border-sky-400/50 bg-background/60 text-center text-sm"
              />
            ) : (
              <button
                type="button"
                onClick={() => setEditingTemp(true)}
                title="Set Temporary Hit Points (a new value replaces the old one)"
                className={`${action} bg-sky-400/10 text-sky-300 ring-1 ring-sky-400/40 hover:bg-sky-400/20`}
              >
                Temp HP{play.tempHp ? `: ${play.tempHp}` : ""}
              </button>
            )}
          </span>
        </div>
      )}
      {editable && !play.dead && n > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <select aria-label="Damage type" value={type} onChange={(e) => setType(e.target.value)} className="h-7 rounded-md border border-border bg-surface px-1">
            <option value="">Any damage type</option>
            {DAMAGE_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
          <select
            aria-label="Resistance, Vulnerability or Immunity"
            value={extra ?? ""}
            onChange={(e) => setExtra((e.target.value || undefined) as DamageDefense | undefined)}
            className="h-7 rounded-md border border-border bg-surface px-1"
          >
            <option value="">No extra defense</option>
            <option value="resistance">Resistance (half)</option>
            <option value="vulnerability">Vulnerability (double)</option>
            <option value="immunity">Immunity (none)</option>
          </select>
          {reduces && (
            <label className="flex items-center gap-1" title={`${reduction!.source}: −${reduction!.amount} from attacks, before Resistance`}>
              <input type="checkbox" checked={fromAttack} onChange={(e) => setFromAttack(e.target.checked)} /> From an attack (−{reduction!.amount})
            </label>
          )}
          {taken !== n && (
            <span className="text-accent">
              You take {taken} damage{known.length ? ` (you have ${known[0] === "immunity" ? "Immunity" : "Resistance"})` : ""}.
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * The HP bar: green above half, amber down to a quarter, red below. Temporary HP is a blue segment.
 * A pale "ghost" trails behind the fill, so lost HP lingers for a moment before draining.
 */
function HpBar({ hp, maxHp, temp }: { hp: number; maxHp: number; temp: number }) {
  const total = Math.max(maxHp, hp + temp);
  const ratio = hp / maxHp;
  const fill =
    ratio > 0.5 ? "from-emerald-600 to-emerald-400" : ratio > 0.25 ? "from-amber-600 to-amber-400" : "from-red-700 to-red-500 animate-pulse";
  const hpPct = (hp / total) * 100;
  const tempPct = (temp / total) * 100;
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted">
          Hit Points
          {ratio <= 0.5 && <span className="ml-2 rounded bg-danger/20 px-1.5 py-0.5 tracking-wider text-danger" title="You have half your Hit Points or fewer. Some features and monsters care about this.">Bloodied</span>}
        </span>
        <span className="font-display text-sm font-bold">
          <span className={ratio <= 0.25 ? "text-danger" : ""}>{hp}</span>
          <span className="text-muted"> / {maxHp}</span>
          {temp > 0 && <span className="text-sky-300"> +{temp}</span>}
        </span>
      </div>
      <div
        role="meter"
        aria-label="Hit points"
        aria-valuemin={0}
        aria-valuemax={maxHp}
        aria-valuenow={hp}
        aria-valuetext={`${hp} of ${maxHp} HP${temp ? `, plus ${temp} temporary` : ""}`}
        className="relative h-6 w-full overflow-hidden rounded-full bg-black/50 shadow-inner ring-1 ring-white/10"
      >
        {/* Ghost: drains after a delay, showing the chunk just lost. */}
        <div className="absolute inset-y-0 left-0 bg-white/30 transition-[width] delay-300 duration-700 ease-out" style={{ width: `${hpPct}%` }} />
        <div className={`absolute inset-y-0 left-0 bg-gradient-to-r ${fill} transition-[width] duration-200`} style={{ width: `${hpPct}%` }}>
          <div className="h-1/2 bg-white/20" />
        </div>
        {temp > 0 && (
          <div className="absolute inset-y-0 bg-gradient-to-r from-sky-500 to-sky-300 transition-all duration-200" style={{ left: `${hpPct}%`, width: `${tempPct}%` }}>
            <div className="h-1/2 bg-white/25" />
          </div>
        )}
        <div className="absolute inset-0 flex items-center justify-center text-xs font-bold tracking-wider text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.9)]">
          {hp} / {maxHp}
        </div>
      </div>
    </div>
  );
}

function DeathSaves({ maxHp, advantage = false, resources = [], rerollOnes = false }: { maxHp: number; advantage?: boolean; resources?: Resource[]; rerollOnes?: boolean }) {
  const { play, editable, update } = usePlay();
  const [last, setLast] = useState<string>();
  const lucky = useLucky({ resources });
  // Relentless Endurance, Last Stand: right after dropping to 0, before any Death Save.
  const fresh = !play.stable && !play.deathSaves.successes && !play.deathSaves.failures;
  const endurance = fresh ? resources.filter((r) => r.atZeroHp && usesLeft(play, r) > 0) : [];
  if (play.stable) {
    return (
      <div className="text-center">
        <div className="font-display text-xl font-bold">Stable</div>
        <p className="text-xs text-muted">0 HP and Unconscious. Regain 1 HP after 1d4 hours if not healed.</p>
        {editable && <button type="button" className={`${btn} mt-1`} onClick={() => update((p) => heal(p, 1, maxHp))}>1d4 hours later: 1 HP</button>}
      </div>
    );
  }
  const row = (kind: "successes" | "failures", color: string) => (
    <div className="flex items-center justify-between gap-2">
      <span className={label}>{kind}</span>
      <span className="flex gap-1">
        {[0, 1, 2].map((i) => {
          const filled = i < play.deathSaves[kind];
          return (
            <button
              key={i}
              type="button"
              disabled={!editable}
              aria-label={`${kind} ${i + 1}`}
              onClick={() =>
                update((p) => {
                  const count = filled ? i : i + 1;
                  const deathSaves = { ...p.deathSaves, [kind]: count };
                  if (kind === "successes" && count >= 3) return { ...p, stable: true, deathSaves: { successes: 0, failures: 0 } };
                  return { ...p, deathSaves, dead: kind === "failures" && count >= 3 };
                })
              }
              className={`h-4 w-4 rounded-full border-2 ${filled ? color : "border-muted"}`}
            />
          );
        })}
      </span>
    </div>
  );
  return (
    <div className="flex flex-col gap-1">
      <div className="text-center font-display text-sm font-bold uppercase tracking-wider">Death Saves</div>
      {row("successes", "border-success bg-success")}
      {row("failures", "border-danger bg-danger")}
      {editable && (
        <button
          type="button"
          className={btn}
          onClick={() => {
            const roll = rollD20(0, lucky.take(advantage ? "advantage" : undefined), { rerollOnes });
            setLast(roll.dice.length > 1 ? `${roll.dice.join(" and ")}, kept ${roll.kept}` : roll.dice[0]);
            // Marked on the turn: in a fight it's refused off your turn, or a second time in one turn.
            update((p) => ({ ...deathSave(p, roll.kept, maxHp), turn: { ...p.turn, deathSave: true } }));
          }}
        >
          Roll death save{advantage ? " (Advantage)" : ""}{last !== undefined ? ` (last: ${last})` : ""}
        </button>
      )}
      {editable && lucky.toggle}
      {editable && endurance.map((r) => (
        <button key={r.name} type="button" className={btn} title={r.value} onClick={() => update((p) => endure(p, r, maxHp))}>
          Use {r.name}{r.atZeroHp?.halfMax ? ` (1 + ${Math.floor(maxHp / 2)} HP)` : " (1 HP)"}
        </button>
      ))}
      {editable && (
        <button type="button" className={btn} title="Someone used the Help action and passed a DC 10 Wisdom (Medicine) check, or used a Healer's Kit or Spare the Dying" onClick={() => update(stabilize)}>
          Stabilized by someone
        </button>
      )}
    </div>
  );
}

/** Raise the Hit Point maximum (Aid) or lower it (life drain). A Long Rest undoes both. */
export function MaxHpChange({ baseMax }: { baseMax: number }) {
  const { play, editable, update } = usePlay();
  const [open, setOpen] = useState(false);
  if (!editable || play.dead) return null;
  if (!open) {
    return (
      <button type="button" className="ml-2 text-xs text-muted underline-offset-2 hover:text-foreground hover:underline" onClick={() => setOpen(true)}>
        Change
      </button>
    );
  }
  const save = (value: string) => {
    const change = Math.trunc(Number(value) || 0);
    if (change !== (play.maxHpChange ?? 0)) update((p) => changeMaxHp(p, change, baseMax));
    setOpen(false);
  };
  return (
    <label className="ml-2 inline-flex flex-wrap items-center gap-1 text-xs text-muted">
      Add or take away until a Long Rest (at 0 you die)
      <input
        type="number"
        autoFocus
        defaultValue={play.maxHpChange ?? ""}
        placeholder="-5"
        onBlur={(e) => save(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="h-7 w-16 rounded-md border border-border bg-background/60 text-center text-foreground"
      />
    </label>
  );
}

function DeadState() {
  const { editable, update } = usePlay();
  return (
    <div className="text-center">
      <div className="font-display text-2xl font-bold text-danger">Dead</div>
      {editable && (
        <button
          type="button"
          className={`${btn} mt-1`}
          title="For magic such as Revivify or Raise Dead, which return you with 1 HP. You come back with 1 Exhaustion level fewer, and your Attunements are gone."
          onClick={() => update(revive)}
        >
          Revive at 1 HP
        </button>
      )}
    </div>
  );
}

export function HeroicInspiration() {
  const { play, editable, update } = usePlay();
  const on = play.heroicInspiration;
  return (
    <button
      type="button"
      disabled={!editable}
      onClick={() => update((p) => ({ ...p, heroicInspiration: !p.heroicInspiration }))}
      aria-pressed={on}
      title={editable ? (on ? "Spend Heroic Inspiration: reroll any die right after rolling it, and use the new roll. If you gain it while you already have it, you can give the new one to a player character without it; otherwise it's lost." : "Gain Heroic Inspiration") : undefined}
      className="flex h-full w-full flex-col items-center justify-center"
    >
      <span className={`h-6 w-6 rounded-full border-2 ${on ? "border-accent bg-accent" : "border-muted"}`} />
      <span className={`${label} mt-1`}><span className="lg:hidden">Inspiration</span><span className="hidden lg:inline">Heroic Inspiration</span></span>
    </button>
  );
}

/** Active conditions in the box; tapping it opens a panel to change them and see their effects. */
export function Conditions({ fx }: { fx: PlayEffects }) {
  const { play, editable, update } = usePlay();
  const dialog = useRef<HTMLDialogElement>(null);
  const implied = fx.conditions.filter((id) => !play.conditions.includes(id));
  const lines = effectLines(fx);
  const nothing = !fx.conditions.length && !play.exhaustion && !play.burning;

  return (
    <>
      <button
        type="button"
        disabled={!editable && nothing}
        onClick={() => dialog.current?.showModal()}
        className="flex w-full flex-wrap gap-1 text-left"
        aria-label="Manage conditions"
      >
        {play.conditions.map((id) => <Chip key={id} id={id} />)}
        {implied.map((id) => <Chip key={id} id={id} implied />)}
        {play.burning && <span className="rounded-full bg-orange-500/20 px-2 py-0.5 text-xs text-orange-300">Burning</span>}
        {play.exhaustion > 0 && <span className="rounded-full bg-danger/20 px-2 py-0.5 text-xs">Exhaustion {play.exhaustion}</span>}
        {nothing && <span className={editable ? "text-muted underline-offset-2 hover:text-foreground hover:underline" : "text-muted"}>{editable ? "Add Active Conditions" : "None"}</span>}
      </button>

      <dialog
        ref={dialog}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-xl border border-border bg-surface p-0 text-foreground backdrop:bg-black/70"
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-border bg-surface px-4 py-3">
          <h3 className="font-display text-lg font-semibold">Conditions</h3>
          <button type="button" onClick={() => dialog.current?.close()} className="text-2xl leading-none text-muted hover:text-foreground" aria-label="Close">×</button>
        </div>

        <div className="flex flex-col gap-4 p-4">
          <div>
            <div className="mb-1 flex items-baseline justify-between">
              <span className="font-semibold">Exhaustion</span>
              <span className="text-xs text-muted">−2 to D20 Tests and −5 ft Speed per level · death at 6</span>
            </div>
            {lockedExhaustion(play) > 0 && (
              <p className="mb-1 text-xs text-danger">{lockedExhaustion(play)} from hunger or thirst: a rest can&apos;t remove {lockedExhaustion(play) === 1 ? "it" : "them"} until you eat and drink in full (Explore page).</p>
            )}
            <div className="grid grid-cols-7 overflow-hidden rounded-md border border-border">
              {[0, 1, 2, 3, 4, 5, 6].map((l) => (
                <button
                  key={l}
                  type="button"
                  disabled={!editable}
                  aria-pressed={play.exhaustion === l}
                  onClick={() => update((p) => setExhaustion(p, l))}
                  className={`border-l border-border py-1.5 text-sm first:border-l-0 ${play.exhaustion === l ? (l ? "bg-danger font-bold text-background" : "bg-accent font-bold text-background") : "hover:bg-surface-2"}`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <ul className="divide-y divide-border">
            {CONDITIONS.filter((c) => c.id !== "exhaustion").map((c) => {
              const on = play.conditions.includes(c.id);
              const viaOther = !on && implied.includes(c.id);
              return (
                <li key={c.id}>
                  <label className={`flex cursor-pointer items-start gap-3 py-2 ${editable ? "" : "cursor-default"}`}>
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={!editable}
                      onChange={() => update((p) => toggleCondition(p, c.id))}
                      className="peer sr-only"
                    />
                    <span
                      aria-hidden
                      className={`mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full border border-border p-0.5 transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-accent ${on ? "bg-accent" : "bg-surface-2"}`}
                    >
                      <span className={`h-3.5 w-3.5 rounded-full bg-foreground transition-transform ${on ? "translate-x-4" : ""}`} />
                    </span>
                    <span className="min-w-0">
                      <span className="font-semibold">{c.name}</span>
                      {viaOther && <span className="ml-2 text-xs text-accent">in effect through another condition</span>}
                      <span className="block text-xs text-muted">{c.summary}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>

          {lines.length > 0 && (
            <div className="rounded-md border border-border bg-surface-2 p-3">
              <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">In effect now</div>
              <ul className="list-disc pl-4 text-sm">{lines.map((l) => <li key={l}>{l}</li>)}</ul>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}

function effectLines(fx: PlayEffects): string[] {
  const has = (id: ConditionId) => fx.conditions.includes(id);
  return [
    fx.d20 && `D20 Tests ${formatModifier(fx.d20)} (already in the sheet's numbers)`,
    fx.speed === 0 && "Speed 0",
    fx.attackRolls && `Your attack rolls: ${fx.attackRolls}`,
    has("grappled") && "Grappled: Disadvantage only on attacks against anyone but the grappler. Use an action to escape (Athletics or Acrobatics against the escape DC)",
    fx.abilityChecks && "Ability checks: disadvantage",
    fx.initiative && `Initiative: ${fx.initiative}`,
    fx.autoFailSaves.length > 0 && "Strength and Dexterity saves: automatic failure",
    fx.disadvantageSaves.length > 0 && "Dexterity saves: disadvantage",
    fx.advantageSaves.length > 0 && "Dexterity saves: advantage (Dodge)",
    fx.coverBonus > 0 && `Cover: +${fx.coverBonus} to AC and Dexterity saves (already in the sheet's numbers)`,
    fx.cover === "total" && "Total Cover: you can't be targeted directly",
    ...fx.attacksAgainst.map((a) => `Attacks against you: ${a}`),
    fx.autoCrit && "Hits from within 5 ft are Critical Hits",
    fx.noActions && "No actions, Bonus Actions or Reactions, no speech and no Concentration",
    has("blinded") && "You fail ability checks that need sight",
    has("deafened") && "You fail ability checks that need hearing",
    has("frightened") && "You can't willingly move closer to the source of your fear",
    has("charmed") && "You can't attack or harm the charmer, who has Advantage on social checks with you",
    has("prone") && "You can only crawl, until you spend half your Speed to stand up",
    fx.resistAll && "Resistance to all damage",
  ].filter(Boolean) as string[];
}

function Chip({ id, implied }: { id: ConditionId; implied?: boolean }) {
  const c = getCondition(id);
  return (
    <span title={c?.summary} className={`rounded-full px-2 py-0.5 text-xs ${implied ? "border border-border text-muted" : "bg-accent/20 text-foreground"}`}>
      {c?.name}
    </span>
  );
}

/** Checkboxes for a few uses, or a counter for a pool or many uses. */
export function Uses({ resource }: { resource: Resource }) {
  const { play, editable, update } = usePlay();
  const max = resource.uses ?? 0;
  if (!max) return null;
  const used = Math.min(max, play.used[resource.name] ?? 0);
  if (resource.pool || max > 8) {
    return (
      <span className="flex items-center gap-1 text-xs">
        {editable && <button type="button" className={btn} disabled={used >= max} onClick={() => update((p) => spend(p, resource.name, max, 1))}>−</button>}
        <span className="font-mono">{max - used}/{max}</span>
        {editable && <button type="button" className={btn} disabled={used <= 0} onClick={() => update((p) => spend(p, resource.name, max, -1))}>+</button>}
      </span>
    );
  }
  return <Boxes total={max} used={used} label={resource.name} onChange={editable ? (n) => update((p) => spend(p, resource.name, max, n - used)) : undefined} />;
}

/** Spent spell slots for one slot level. */
export function Slots({ slot }: { slot: { level: number; count: number; pact?: boolean } }) {
  const { play, editable, update } = usePlay();
  const key = slotKey(slot);
  const used = Math.min(slot.count, play.slotsUsed[key] ?? 0);
  return (
    <Boxes
      total={slot.count}
      used={used}
      label={`level ${slot.level} slot`}
      onChange={editable ? (n) => update((p) => spendSlot(p, key, slot.count, n - used)) : undefined}
    />
  );
}

/** A row of boxes: filled ones are spent. Clicking box i sets the spent count to i+1 (or i, to un-spend). */
function Boxes({ total, used, label: what, onChange }: { total: number; used: number; label: string; onChange?: (used: number) => void }) {
  return (
    <span className="flex flex-wrap gap-1">
      {Array.from({ length: total }, (_, i) => {
        const spent = i < used;
        return (
          <button
            key={i}
            type="button"
            disabled={!onChange}
            onClick={() => onChange?.(spent ? i : i + 1)}
            aria-label={`${what} ${i + 1}: ${spent ? "spent" : "available"}`}
            className={`h-4 w-4 rounded-sm border-2 ${spent ? "border-accent bg-accent" : "border-muted"}`}
          />
        );
      })}
    </span>
  );
}

/** Short Rest (spend Hit Point Dice) and Long Rest buttons. */
export function Rests({
  maxHp,
  hitDice,
  conMod,
  resources,
  heroicOnLongRest,
  memorize = false,
  portentDice = 0,
  effects = { exhaustion: 0, tempHp: 0 },
  awake = false,
}: {
  maxHp: number;
  /** Hit Point Dice pools by die size (several with multiclassing). */
  hitDice: { name: string; die: number; count: number }[];
  conMod: number;
  resources: Resource[];
  heroicOnLongRest: boolean;
  /** Wizard Memorize Spell (level 5): swap a prepared spell after a Short Rest. */
  memorize?: boolean;
  /** Diviner Portent: d20s rolled when a Long Rest finishes. */
  portentDice?: number;
  /** Exhaustion lost on a Short Rest (Tireless) and Temporary HP after any rest (Celestial Resilience). */
  effects?: { exhaustion: number; tempHp: number };
  /** Trance (elf): a Long Rest without sleep, so Concentration can go on. */
  awake?: boolean;
}) {
  const { play, editable, update } = usePlay();
  const [open, setOpen] = useState(false);
  const [rolls, setRolls] = useState<{ pool: string; roll: number }[]>([]);
  const [manual, setManual] = useState("");
  const [poolName, setPoolName] = useState(hitDice[0]?.name ?? "Hit Dice");
  if (!editable) return null;

  const pool = hitDice.find((h) => h.name === poolName) ?? hitDice[0];
  const hitDie = pool?.die ?? 8;
  const leftIn = (h: { name: string; count: number }) => h.count - (play.used[h.name] ?? 0) - rolls.filter((r) => r.pool === h.name).length;
  const left = pool ? leftIn(pool) : 0;
  const totalLeft = hitDice.reduce((n, h) => n + leftIn(h), 0);
  const healing = rolls.reduce((sum, r) => sum + hitDieHealing(r.roll, conMod), 0);
  const hp = currentHp(play, maxHp);
  const restable = canRest(play, maxHp);
  const regain = resources.filter((r) => r.shortRegain).map((r) => r.name);
  const addRoll = (r: number) => pool && left > 0 && hp + healing < maxHp && setRolls((x) => [...x, { pool: pool.name, roll: Math.max(1, Math.min(hitDie, r)) }]);
  const close = () => { setOpen(false); setRolls([]); setManual(""); };
  const spent = () => rolls.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.pool]: (acc[r.pool] ?? 0) + 1 }), {});

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex gap-2">
        <button type="button" className={btn} disabled={!restable} title={restable ? undefined : "You need at least 1 HP to rest"} onClick={() => setOpen((o) => !o)}>
          Short Rest
        </button>
        <button
          type="button"
          className={btn}
          disabled={!restable}
          title={restable ? undefined : "You need at least 1 HP to rest"}
          onClick={() => {
            if (window.confirm("Finish a Long Rest? You regain all HP, Hit Dice, spell slots and uses, lose 1 Exhaustion level, and lose Temporary HP." + (lockedExhaustion(play) ? " Exhaustion from hunger or thirst stays until you eat and drink in full." : "") + ` It takes ${awake ? 4 : 8} hours, and must start at least 16 hours after your last one. If Initiative, damage, a spell (not a cantrip) or an hour of exertion stopped it, resume it with 1 extra hour for each interruption, or cancel here and finish a Short Rest instead if you had rested for at least 1 hour.` + (effects.tempHp ? ` Then you gain ${effects.tempHp} Temporary HP (Celestial Resilience).` : ""))) {
              const portent = Array.from({ length: portentDice }, () => rollDie(20));
              update((p) => longRest(p, maxHp, { heroicInspiration: heroicOnLongRest, portent, tempHp: effects.tempHp, awake }));
              close();
            }
          }}
        >
          Long Rest
        </button>
      </div>
      {open && restable && (
        <div className="w-full max-w-sm rounded-xl border border-border bg-surface-2 p-3 text-sm">
          <div className="font-display font-semibold">Short Rest</div>
          <p className="mt-1 text-xs text-muted">
            Spend Hit Point Dice to heal: each heals d{hitDie} {formatModifier(conMod)} (at least 1). HP {hp}/{maxHp} · Hit Dice left {totalLeft}.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {hitDice.length > 1 && (
              <select aria-label="Hit Die to spend" value={pool?.name} onChange={(e) => setPoolName(e.target.value)} className="rounded-md border border-border bg-surface px-1 py-0.5">
                {hitDice.map((h) => <option key={h.name} value={h.name}>d{h.die} ({leftIn(h)} left)</option>)}
              </select>
            )}
            <button type="button" className={btn} disabled={left <= 0 || hp + healing >= maxHp} onClick={() => addRoll(rollDie(hitDie))}>
              Roll d{hitDie}
            </button>
            <input
              type="number"
              min={1}
              max={hitDie}
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder="or your roll"
              aria-label="Your Hit Die roll"
              className="w-24 rounded-md border border-border bg-surface px-1 py-0.5 text-center"
            />
            <button type="button" className={btn} disabled={!Number(manual) || left <= 0} onClick={() => { addRoll(Number(manual)); setManual(""); }}>
              Add
            </button>
          </div>
          {rolls.length > 0 && (
            <p className="mt-2 text-xs">
              Rolled {rolls.map((r) => r.roll).join(", ")} → <span className="font-semibold">+{healing} HP</span>
            </p>
          )}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              className="rounded-md bg-accent px-3 py-1 text-xs font-semibold text-background hover:bg-accent-strong"
              onClick={() => { update((p) => shortRest(p, resources, maxHp, spent(), healing, { memorize, ...effects })); close(); }}
            >
              Finish Short Rest
            </button>
            <button type="button" className={btn} onClick={close}>Cancel</button>
          </div>
          <p className="mt-2 text-[11px] text-muted">
            It takes 1 hour. Rolling Initiative, taking damage or casting a spell other than a cantrip stops it, and then it gives nothing. Also restores Short Rest uses and Pact Magic slots{regain.length > 0 && `, and 1 use of ${regain.join(", ")}`}.
            {effects.exhaustion > 0 && ` Exhaustion −${effects.exhaustion} (Tireless).`}
            {effects.tempHp > 0 && ` You gain ${effects.tempHp} Temporary HP (Celestial Resilience).`}
            {memorize && " Afterwards you can swap one prepared spell (Memorize Spell) on the Spells page."}
          </p>
        </div>
      )}
    </div>
  );
}
