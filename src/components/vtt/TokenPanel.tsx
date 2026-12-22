"use client";

import { useState, useTransition } from "react";
import { adjustHp, monsterRoll, setFoeTrack, setTokenStats, toggleTokenCondition } from "@/app/campaigns/combatActions";
import { deleteToken, editToken } from "@/app/campaigns/mapActions";
import { inputClass } from "@/components/wizard/ui";
import { CONDITIONS } from "@/lib/rules/conditions";
import { ABILITY_NAMES, type CombatMode } from "@/lib/vtt/combat";
import type { MapToken, MapView } from "@/lib/vtt/map";
import type { CombatView, PartyCard } from "@/lib/vtt/table";
import { DURATIONS, DURATION_LABELS, type Duration } from "@/lib/vtt/timers";
import { hpText } from "./CombatPanel";
import { useMonster } from "./useMonster";

const quiet = "rounded-md border border-border px-2.5 py-1.5 text-sm hover:border-accent disabled:opacity-50";
const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"] as const;
type Done = { ok: boolean; error?: string };

export interface CustomSave {
  name: string;
  ability: (typeof ABILITIES)[number];
  dc: number;
  damage: { dice: string; type: string }[];
  half: boolean;
}

/** Picking targets on the map for an attack (one target) or an effect with a saving throw (several). */
export type Targeting =
  | { kind: "attack"; attacker: string; attack: string; label: string; target?: string }
  | { kind: "save"; source?: string; action?: string; custom?: CustomSave; label: string; targets: string[] };

const DAMAGE_TYPES = ["Acid", "Bludgeoning", "Cold", "Fire", "Force", "Lightning", "Necrotic", "Piercing", "Poison", "Psychic", "Radiant", "Slashing", "Thunder"];

/** What a tapped token is, and what can be done with it: HP, conditions, attacks and effects. */
export function TokenPanel({
  campaignId,
  map,
  token,
  card,
  isDm,
  me,
  mode,
  inCombat,
  combat,
  onChanged,
  onClose,
  onTarget,
}: {
  campaignId: string;
  map: MapView;
  token: MapToken;
  card?: PartyCard;
  isDm: boolean;
  me: string;
  mode: CombatMode;
  inCombat: boolean;
  combat?: CombatView;
  onChanged: () => void;
  onClose: () => void;
  onTarget: (t: Targeting) => void;
}) {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const [tab, setTab] = useState<"main" | "conditions" | "stats">("main");
  const mine = !!token.ownerId && token.ownerId === me;
  const controls = isDm || mine;
  const monster = useMonster(token.monsterId);
  const run = (fn: () => Promise<Done>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      setError(r.ok ? undefined : r.error);
      if (r.ok) after?.();
      onChanged();
    });
  const rolling = mode !== "manual";
  const conditions = card ? card.conditionIds : (token.conditions ?? []);

  return (
    <div className="flex max-h-[46dvh] flex-col gap-2 overflow-y-auto rounded-xl border border-border bg-surface/95 p-3 text-sm shadow-2xl backdrop-blur">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 h-6 w-6 shrink-0 rounded-full" style={{ background: token.color }} />
        <div className="min-w-0 flex-1">
          <div className="font-semibold">
            {token.name}
            {token.hidden && <span className="ml-2 text-xs font-normal text-muted">hidden from players</span>}
          </div>
          <div className="text-xs text-muted">
            {[token.size, monster ? `${monster.type}, CR ${monster.crLabel}` : undefined, hpText(token, card), card ? `AC ${card.armorClass}` : token.ac !== undefined ? `AC ${token.ac}` : undefined, card ? `Speed ${card.speed} ft` : monster ? `Speed ${monster.speed}` : undefined]
              .filter(Boolean)
              .join(" · ")}
          </div>
          {conditions.length > 0 && <div className="text-xs text-danger">{conditions.map((c) => CONDITIONS.find((k) => k.id === c)?.name ?? c).join(", ")}</div>}
        </div>
        <button onClick={onClose} aria-label="Close" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-foreground">
          ✕
        </button>
      </div>

      {controls && (
        <div className="flex gap-1 border-b border-border text-xs">
          {(["main", "conditions", ...(monster && isDm ? (["stats"] as const) : [])] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`border-b-2 px-2 py-1.5 capitalize ${tab === t ? "border-accent text-foreground" : "border-transparent text-muted"}`}>
              {t === "main" ? "Actions & HP" : t === "stats" ? "Stat block" : "Conditions"}
            </button>
          ))}
        </div>
      )}

      {controls && tab === "main" && (
        <>
          <HpControls campaignId={campaignId} token={token} isDm={isDm} isPc={!!card} pending={pending} run={run} />
          {isDm && monster && inCombat && combat && <FoeTracker campaignId={campaignId} token={token} monster={monster} track={combat.foes?.[token.id] ?? {}} pending={pending} run={run} />}
          {rolling ? (
            <Attacks campaignId={campaignId} token={token} card={card} monster={monster} inCombat={inCombat} onTarget={onTarget} />
          ) : (
            <p className="text-xs text-muted">By hand: roll attacks in chat (or with real dice), then change HP above.</p>
          )}
        </>
      )}

      {controls && tab === "conditions" && (
        <ConditionsTab campaignId={campaignId} token={token} conditions={conditions} inCombat={inCombat} timers={combat?.timers.filter((t) => t.tokenId === token.id) ?? []} names={(id) => map.tokens.find((t) => t.id === id)?.name ?? "?"} pending={pending} run={run} />
      )}

      {isDm && tab === "stats" && monster && (
        <div className="flex flex-col gap-2 text-xs">
          <div className="grid grid-cols-6 gap-1 text-center">
            {ABILITIES.map((a) => {
              const score = monster.scores[a];
              const mod = Math.floor((score - 10) / 2);
              const save = monster.saves?.[a] ?? mod;
              return (
                <div key={a} className="rounded border border-border p-1">
                  <div className="font-semibold uppercase">{a}</div>
                  <div>{score}</div>
                  <button disabled={pending} title={`${ABILITY_NAMES[a]} check`} onClick={() => run(() => monsterRoll(campaignId, token.id, a, "check", false))} className="block w-full rounded hover:bg-surface-2">
                    {mod >= 0 ? `+${mod}` : mod}
                  </button>
                  <button disabled={pending} title={`${ABILITY_NAMES[a]} save`} onClick={() => run(() => monsterRoll(campaignId, token.id, a, "save", false))} className="block w-full rounded text-muted hover:bg-surface-2">
                    save {save >= 0 ? `+${save}` : save}
                  </button>
                </div>
              );
            })}
          </div>
          <p className="text-muted">Tap a modifier to roll a check, or “save” to roll a save, into the chat.</p>
          {[monster.skills && `Skills ${monster.skills}`, monster.resistances && `Resistances ${monster.resistances}`, monster.immunities && `Immunities ${monster.immunities}`, monster.vulnerabilities && `Vulnerabilities ${monster.vulnerabilities}`, `Senses ${monster.senses}`, `Languages ${monster.languages}`]
            .filter(Boolean)
            .map((l) => (
              <p key={l as string}>{l}</p>
            ))}
          {(["traits", "actions", "bonusActions", "reactions", "legendary"] as const).map((sec) =>
            monster[sec]?.length ? (
              <div key={sec}>
                <div className="mt-1 font-semibold">{{ traits: "Traits", actions: "Actions", bonusActions: "Bonus Actions", reactions: "Reactions", legendary: "Legendary Actions" }[sec]}</div>
                {monster[sec]!.map((e) => (
                  <p key={e.name} className="mt-0.5">
                    <span className="font-semibold italic">{e.name}.</span> {e.text}
                  </p>
                ))}
              </div>
            ) : null,
          )}
          <p className="text-[10px] text-muted">Stat block from the SRD 5.2 (CC-BY-4.0).</p>
        </div>
      )}

      {isDm && (
        <div className="flex flex-wrap gap-2 border-t border-border pt-2">
          <button disabled={pending} className={quiet} onClick={() => run(() => editToken(campaignId, map.id, token.id, { hidden: !token.hidden }))}>
            {token.hidden ? "Reveal" : "Hide"}
          </button>
          <button disabled={pending} className={`${quiet} hover:border-danger hover:text-danger`} onClick={() => run(() => deleteToken(campaignId, map.id, token.id), onClose)}>
            Remove token
          </button>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}

type Timer = CombatView["timers"][number];

/** When a condition's clock runs out, in words. */
export function timerText(t: Timer, names: (id: string) => string): string {
  const whose = t.of === t.tokenId ? "its" : `${names(t.of)}'s`;
  const parts: string[] = [];
  if (t.count !== null) parts.push(t.count > 1 ? `${t.count} rounds left` : `until the ${t.until} of ${whose} next turn`);
  if (t.save) parts.push(`DC ${t.save.dc} ${ABILITY_NAMES[t.save.ability as (typeof ABILITIES)[number]] ?? t.save.ability} save at the end of each of its turns`);
  return parts.join("; ");
}

/** Turn conditions on and off; in a fight, say how long a new one lasts and whether a save ends it. */
function ConditionsTab({ campaignId, token, conditions, inCombat, timers, names, pending, run }: { campaignId: string; token: MapToken; conditions: string[]; inCombat: boolean; timers: Timer[]; names: (id: string) => string; pending: boolean; run: (fn: () => Promise<Done>) => void }) {
  const [duration, setDuration] = useState<Duration>("removed");
  const [save, setSave] = useState<{ on: boolean; ability: (typeof ABILITIES)[number]; dc: number }>({ on: false, ability: "wis", dc: 13 });
  const timer = inCombat && (duration !== "removed" || save.on) ? { duration, ...(save.on ? { save: { ability: save.ability, dc: save.dc } } : {}) } : undefined;
  return (
    <div className="flex flex-col gap-2">
      {inCombat && (
        <div className="flex flex-wrap items-center gap-1 text-xs">
          <span className="text-muted">A new condition lasts</span>
          <select aria-label="How long it lasts" value={duration} onChange={(e) => setDuration(e.target.value as Duration)} className="rounded-md border border-border bg-surface px-2 py-1.5">
            {DURATIONS.map((d) => (
              <option key={d} value={d}>
                {DURATION_LABELS[d]}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={save.on} onChange={(e) => setSave({ ...save, on: e.target.checked })} />
            repeat save
          </label>
          {save.on && (
            <>
              <select aria-label="Save ability" value={save.ability} onChange={(e) => setSave({ ...save, ability: e.target.value as (typeof ABILITIES)[number] })} className="rounded-md border border-border bg-surface px-2 py-1.5">
                {ABILITIES.map((a) => (
                  <option key={a} value={a}>
                    {ABILITY_NAMES[a]}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-1">
                DC
                <input type="number" min={1} max={40} value={save.dc} onChange={(e) => setSave({ ...save, dc: Math.max(1, Math.min(40, Number(e.target.value) || 1)) })} className="w-14 rounded-md border border-border bg-surface px-2 py-1.5" />
              </label>
            </>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-1">
        {CONDITIONS.filter((c) => c.id !== "exhaustion").map((c) => {
          const on = conditions.includes(c.id);
          return (
            <button
              key={c.id}
              title={c.summary}
              disabled={pending}
              aria-pressed={on}
              onClick={() => run(() => toggleTokenCondition(campaignId, token.id, c.id, on ? undefined : timer))}
              className={`rounded-full border px-2.5 py-1.5 text-xs ${on ? "border-danger bg-danger/15 text-danger" : "border-border text-muted hover:text-foreground"}`}
            >
              {c.name}
            </button>
          );
        })}
      </div>
      {timers.map((t) => (
        <p key={t.id} className="text-xs text-muted">
          <span className="font-semibold text-foreground">{CONDITIONS.find((c) => c.id === t.condition)?.name ?? t.condition}:</span> {timerText(t, names)}
        </p>
      ))}
    </div>
  );
}

/** The DM's tracking of a monster's limited actions in this fight. */
function FoeTracker({ campaignId, token, monster, track, pending, run }: { campaignId: string; token: MapToken; monster: NonNullable<ReturnType<typeof useMonster>>; track: NonNullable<CombatView["foes"]>[string]; pending: boolean; run: (fn: () => Promise<Done>) => void }) {
  const recharge = [...(monster.actions ?? []), ...(monster.bonusActions ?? [])].map((e) => e.name).filter((n) => /\(Recharge/i.test(n));
  const uses = monster.legendaryUses;
  const max = uses ? (track.lair ? (uses.lair ?? uses.uses) : uses.uses) : 0;
  const used = track.legendary ?? 0;
  const set = (o: Record<string, unknown>) => run(() => setFoeTrack(campaignId, { tokenId: token.id, ...o }));
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-border p-2 text-xs">
      {recharge.map((n) => {
        const spent = !!track.spent?.includes(n);
        return (
          <div key={n} className="flex items-center justify-between gap-2">
            <span>
              {n}: <span className={spent ? "text-danger" : "text-success"}>{spent ? "spent" : "ready"}</span>
            </span>
            <button disabled={pending} className={quiet} onClick={() => set(spent ? { ready: n } : { spend: n })}>
              {spent ? "Mark ready" : "Mark spent"}
            </button>
          </div>
        );
      })}
      {uses && (
        <div className="flex flex-wrap items-center gap-2">
          <span>
            Legendary Actions: {Math.max(0, max - used)} of {max} left
          </span>
          <button disabled={pending || used <= 0} className={quiet} aria-label="Give one back" onClick={() => set({ legendary: used - 1 })}>
            +1
          </button>
          <button disabled={pending || used >= max} className={quiet} aria-label="Use one" onClick={() => set({ legendary: used + 1 })}>
            −1
          </button>
          {uses.lair !== undefined && (
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={!!track.lair} onChange={(e) => set({ lair: e.target.checked })} />
              in its lair ({uses.lair})
            </label>
          )}
        </div>
      )}
      <label className="flex items-center gap-1">
        <input type="checkbox" checked={!!track.dodging} onChange={(e) => set({ dodging: e.target.checked })} />
        Dodging (until the start of its next turn)
      </label>
      <p className="text-muted">Recharge rolls and Legendary Actions come back at the start of its turn; the app refuses a spent ability.</p>
    </div>
  );
}

function HpControls({ campaignId, token, isDm, isPc, pending, run }: { campaignId: string; token: MapToken; isDm: boolean; isPc: boolean; pending: boolean; run: (fn: () => Promise<Done>) => void }) {
  const [amount, setAmount] = useState("");
  const [editing, setEditing] = useState(false);
  const [maxHp, setMaxHp] = useState(String(token.maxHp ?? ""));
  const [ac, setAc] = useState(String(token.ac ?? ""));
  const n = Number(amount);
  const change = (kind: "damage" | "heal" | "temp") => {
    if (!n) return;
    run(() => adjustHp(campaignId, { tokenId: token.id, kind, amount: n }));
    setAmount("");
  };
  // A token without HP (a hand-made NPC) gets them set first.
  if (!isPc && token.maxHp === undefined && isDm && !editing) {
    return (
      <button className={`${quiet} self-start`} onClick={() => setEditing(true)}>
        Set HP and AC
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1">
        <input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} placeholder="HP" aria-label="Amount of HP" className={`${inputClass} w-16 px-2 py-1.5 text-center`} />
        <button disabled={pending || !n} className={`${quiet} hover:border-danger`} onClick={() => change("damage")}>Damage</button>
        <button disabled={pending || !n} className={quiet} onClick={() => change("heal")}>Heal</button>
        <button disabled={pending || !n} className={quiet} title="Temporary Hit Points (they don't stack: the higher stays)" onClick={() => change("temp")}>Temp HP</button>
        {isDm && !isPc && (
          <button className="ml-auto text-xs text-muted hover:text-foreground" onClick={() => setEditing((e) => !e)}>
            {editing ? "Done" : "Edit HP/AC"}
          </button>
        )}
      </div>
      {editing && isDm && !isPc && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col text-xs">
            HP maximum
            <input inputMode="numeric" value={maxHp} onChange={(e) => setMaxHp(e.target.value.replace(/\D/g, ""))} className={`${inputClass} w-20 px-2 py-1`} />
          </label>
          <label className="flex flex-col text-xs">
            AC
            <input inputMode="numeric" value={ac} onChange={(e) => setAc(e.target.value.replace(/\D/g, ""))} className={`${inputClass} w-16 px-2 py-1`} />
          </label>
          <button
            disabled={pending}
            className={quiet}
            onClick={() => {
              run(() => setTokenStats(campaignId, { tokenId: token.id, ...(maxHp ? { maxHp: Number(maxHp) } : {}), ...(ac ? { ac: Number(ac) } : {}) }));
              setEditing(false);
            }}
          >
            Save
          </button>
        </div>
      )}
    </div>
  );
}

function Attacks({ campaignId, token, card, monster, inCombat, onTarget }: { campaignId: string; token: MapToken; card?: PartyCard; monster?: ReturnType<typeof useMonster>; inCombat: boolean; onTarget: (t: Targeting) => void }) {
  const [custom, setCustom] = useState(false);
  void campaignId;
  const attacks = card
    ? card.attacks.filter((a) => a.bonus !== undefined && !a.save).map((a) => ({ name: a.name, detail: `${a.bonus! >= 0 ? "+" : ""}${a.bonus} · ${a.damage}${a.range ? ` · ${a.range}` : ""}` }))
    : (monster?.rolls ?? []).filter((r) => r.kind === "attack").map((r) => ({ name: r.name, detail: `+${r.bonus} · ${r.damage.map((d) => `${d.dice} ${d.type}`).join(" + ")}${r.reach ? ` · reach ${r.reach} ft` : ""}${r.range ? ` · ${r.range[0]}/${r.range[1]} ft` : ""}` }));
  const saves = card
    ? card.attacks.filter((a) => a.save).map((a) => ({ name: a.name, detail: `DC ${a.save!.dc} ${a.save!.ability.toUpperCase()} · ${a.damage}` }))
    : (monster?.rolls ?? []).filter((r) => r.kind === "save").map((r) => ({ name: r.name, detail: `DC ${r.dc} ${r.ability?.toUpperCase()}${r.damage.length ? ` · ${r.damage.map((d) => `${d.dice} ${d.type}`).join(" + ")}` : ""}${r.half ? ", half on save" : ""}${r.area ? ` · ${r.area}` : ""}` }));
  return (
    <div className="flex flex-col gap-1">
      {!inCombat && <p className="text-xs text-muted">Not in a fight: rolls still work, and results apply at once.</p>}
      {attacks.length > 0 && <div className="text-xs font-semibold">Attack</div>}
      {attacks.map((a) => (
        <button key={a.name} onClick={() => onTarget({ kind: "attack", attacker: token.id, attack: a.name, label: a.name })} className="flex items-baseline justify-between gap-2 rounded-md border border-border px-2 py-1.5 text-left hover:border-accent">
          <span className="font-semibold">{a.name}</span>
          <span className="truncate text-xs text-muted">{a.detail}</span>
        </button>
      ))}
      {saves.length > 0 && <div className="mt-1 text-xs font-semibold">Saving throw effects</div>}
      {saves.map((a) => (
        <button key={a.name} onClick={() => onTarget({ kind: "save", source: token.id, action: a.name, label: a.name, targets: [] })} className="flex items-baseline justify-between gap-2 rounded-md border border-border px-2 py-1.5 text-left hover:border-accent">
          <span className="font-semibold">{a.name}</span>
          <span className="truncate text-xs text-muted">{a.detail}</span>
        </button>
      ))}
      {!attacks.length && !saves.length && <p className="text-xs text-muted">{token.monsterId ? "Loading its actions…" : "No attacks on this token. Use a custom effect, or roll in chat."}</p>}
      <button onClick={() => setCustom((c) => !c)} className="mt-1 self-start text-xs text-accent hover:underline">
        {custom ? "Close" : "Spell or effect with a saving throw…"}
      </button>
      {custom && <CustomSaveForm defaultDc={card?.spellDc} onGo={(c) => onTarget({ kind: "save", source: token.id, custom: c, label: c.name, targets: [] })} />}
    </div>
  );
}

function CustomSaveForm({ defaultDc, onGo }: { defaultDc?: number; onGo: (c: CustomSave) => void }) {
  const [name, setName] = useState("");
  const [ability, setAbility] = useState<CustomSave["ability"]>("dex");
  const [dc, setDc] = useState(String(defaultDc ?? 13));
  const [dice, setDice] = useState("");
  const [type, setType] = useState("Fire");
  const [half, setHalf] = useState(true);
  const valid = name.trim() && Number(dc) > 0 && (!dice || /^\d{1,3}(d\d{1,3})?([+-]\d{1,3})?$/.test(dice));
  return (
    <form
      className="flex flex-col gap-2 rounded-lg border border-border p-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onGo({ name: name.trim(), ability, dc: Number(dc), damage: dice ? [{ dice, type }] : [], half });
      }}
    >
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name (Fireball)" maxLength={60} className={`${inputClass} py-1.5`} />
      <div className="flex flex-wrap gap-2">
        <select value={ability} onChange={(e) => setAbility(e.target.value as CustomSave["ability"])} aria-label="Saving throw" className={`${inputClass} w-auto py-1.5`}>
          {ABILITIES.map((a) => (
            <option key={a} value={a}>{ABILITY_NAMES[a]}</option>
          ))}
        </select>
        <label className="flex items-center gap-1 text-xs">
          DC
          <input inputMode="numeric" value={dc} onChange={(e) => setDc(e.target.value.replace(/\D/g, ""))} className={`${inputClass} w-14 px-2 py-1.5`} />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <input value={dice} onChange={(e) => setDice(e.target.value.replace(/\s/g, ""))} placeholder="Damage (8d6)" className={`${inputClass} w-28 py-1.5`} />
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Damage type" className={`${inputClass} w-auto py-1.5`}>
          {DAMAGE_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <label className="flex items-center gap-2 text-xs">
        <input type="checkbox" checked={half} onChange={(e) => setHalf(e.target.checked)} />
        Half damage on a successful save
      </label>
      <button disabled={!valid} className="self-start rounded-md bg-accent px-3 py-1.5 text-sm font-semibold text-background disabled:opacity-50">
        Pick targets
      </button>
    </form>
  );
}
