"use client";

import { useState, useTransition } from "react";
import {
  applyPending,
  beginRound,
  cancelPending,
  endCombat,
  leaveCombat,
  moveInOrder,
  nextTurn,
  rollForInitiative,
  setInitiative,
  setMode,
  startCombat,
  toggleReaction,
} from "@/app/campaigns/combatActions";
import { inputBase } from "@/components/wizard/ui";
import { COMBAT_MODES, MODE_LABELS, type CombatMode } from "@/lib/vtt/combat";
import { isDown, type MapToken, type MapView } from "@/lib/vtt/map";
import type { CombatView, PartyCard } from "@/lib/vtt/table";

const button = "rounded-md bg-accent px-3 py-2 text-sm font-semibold text-background hover:bg-accent-strong disabled:opacity-50";
const quiet = "rounded-md border border-border px-3 py-2 text-sm hover:border-accent disabled:opacity-50";
type Done = { ok: boolean; error?: string };

const HEALTH_LABEL = { unhurt: "Unhurt", hurt: "Hurt", bloodied: "Bloodied", down: "Down" } as const;

/** HP as this viewer may see it: numbers for the DM and characters, a word for monsters to players. */
export function hpText(t: MapToken | undefined, card: PartyCard | undefined): string {
  if (card) return card.dead ? "Dead" : `${card.hp}/${card.maxHp} HP`;
  if (!t) return "";
  if (t.maxHp !== undefined) return `${t.hp ?? t.maxHp}/${t.maxHp} HP`;
  if (t.health) return HEALTH_LABEL[t.health];
  return "";
}

export function CombatPanel({
  campaignId,
  mode,
  combat,
  map,
  party,
  me,
  isDm,
  onChanged,
  onFocus,
}: {
  campaignId: string;
  mode: CombatMode;
  combat: CombatView | null;
  map: MapView | null;
  party: PartyCard[];
  me: string;
  isDm: boolean;
  onChanged: () => void;
  onFocus: (tokenId: string) => void;
}) {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Done>) =>
    start(async () => {
      const r = await fn();
      setError(r.ok ? undefined : r.error);
      onChanged();
    });
  const tokens = new Map((map?.tokens ?? []).map((t) => [t.id, t]));
  const cards = new Map(party.map((c) => [c.characterId, c]));
  const mine = (t?: MapToken) => !!t?.ownerId && t.ownerId === me;
  const current = combat?.currentTokenId;
  const myTurn = !!current && (isDm || mine(tokens.get(current)));

  return (
    <div className="flex flex-col gap-4">
      {isDm && <ModePicker campaignId={campaignId} mode={mode} onChanged={onChanged} />}
      {!isDm && (
        <p className="rounded-lg bg-surface-2 px-3 py-2 text-xs text-muted">
          <span className="font-semibold text-foreground">{MODE_LABELS[mode].name}.</span> {MODE_LABELS[mode].detail}
        </p>
      )}

      {!combat ? (
        isDm ? (
          map ? <StartCombat campaignId={campaignId} map={map} onChanged={onChanged} /> : <p className="text-sm text-muted">Show a map with tokens first.</p>
        ) : (
          <p className="text-sm text-muted">No fight right now.</p>
        )
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-lg font-semibold">{combat.round === 0 ? "Rolling Initiative" : `Round ${combat.round}`}</span>
            {combat.mapId !== map?.id && <span className="text-xs text-accent">The fight is on another map.</span>}
          </div>
          <ol className="flex flex-col gap-1">
            {combat.order.map((e, i) => {
              const t = tokens.get(e.tokenId);
              const card = t?.characterId ? cards.get(t.characterId) : undefined;
              const isCurrent = e.tokenId === current;
              const out = t ? isDown(t) || t.health === "down" : false;
              const canEdit = isDm || mine(t);
              return (
                <li key={e.tokenId} className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 ${isCurrent ? "border-accent bg-accent/15" : "border-border"} ${out ? "opacity-50" : ""}`}>
                  <InitiativeBox value={e.initiative} editable={canEdit} onSet={(v) => run(() => setInitiative(campaignId, e.tokenId, v))} />
                  {e.initiative === null && canEdit && (
                    <button disabled={pending} onClick={() => run(() => rollForInitiative(campaignId, [e.tokenId]))} aria-label={`Roll Initiative for ${t?.name ?? "them"}`} title="Roll Initiative" className="-ml-1 grid h-9 w-9 shrink-0 place-items-center rounded-md border border-accent text-base hover:bg-accent/15 disabled:opacity-50">
                      🎲
                    </button>
                  )}
                  <button onClick={() => onFocus(e.tokenId)} className="min-w-0 flex-1 text-left">
                    <span className="flex items-center gap-1.5">
                      {t && <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: t.color }} />}
                      <span className={`truncate text-sm ${isCurrent ? "font-semibold" : ""}`}>{t?.name ?? "Someone"}</span>
                      {t?.hidden && <span className="text-[10px] text-muted">hidden</span>}
                      {e.surprised && <span className="text-[10px] text-accent">surprised</span>}
                    </span>
                    <span className="block text-xs text-muted">{out ? "Out of the fight" : hpText(t, card)}</span>
                  </button>
                  {canEdit && (
                    <button
                      title={e.reaction ? "Reaction used (comes back at the start of its turn)" : "Reaction available"}
                      aria-pressed={!!e.reaction}
                      onClick={() => run(() => toggleReaction(campaignId, e.tokenId))}
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${e.reaction ? "bg-surface-2 text-muted line-through" : "border border-border"}`}
                    >
                      R
                    </button>
                  )}
                  {isDm && (
                    <span className="flex flex-col">
                      <button aria-label="Move up" disabled={i === 0 || pending} onClick={() => run(() => moveInOrder(campaignId, e.tokenId, -1))} className="px-1 text-xs leading-none text-muted hover:text-foreground disabled:opacity-30">▲</button>
                      <button aria-label="Move down" disabled={i === combat.order.length - 1 || pending} onClick={() => run(() => moveInOrder(campaignId, e.tokenId, 1))} className="px-1 text-xs leading-none text-muted hover:text-foreground disabled:opacity-30">▼</button>
                    </span>
                  )}
                  {isDm && (
                    <button aria-label={`Take ${t?.name ?? "it"} out of the fight`} title="Take out of the fight" onClick={() => run(() => leaveCombat(campaignId, e.tokenId))} className="px-1 text-xs text-muted hover:text-danger">
                      ✕
                    </button>
                  )}
                </li>
              );
            })}
          </ol>

          <div className="flex flex-wrap gap-2">
            {combat.order.some((e) => e.initiative === null && (isDm || mine(tokens.get(e.tokenId)))) && (
              <button disabled={pending} className={button} onClick={() => run(() => rollForInitiative(campaignId))}>
                {isDm ? "Roll for everyone left" : "Roll my Initiative"}
              </button>
            )}
            {isDm && combat.round === 0 && (
              <button disabled={pending} className={quiet} title="Anyone without Initiative goes last until they roll" onClick={() => run(() => beginRound(campaignId))}>
                Start round 1
              </button>
            )}
            {combat.round > 0 && myTurn && (
              <button disabled={pending} className={button} onClick={() => run(() => nextTurn(campaignId))}>
                {isDm ? "Next turn" : "End my turn"}
              </button>
            )}
            {isDm && combat.round > 0 && (
              <button disabled={pending} className={quiet} onClick={() => run(() => nextTurn(campaignId, true))}>
                Back
              </button>
            )}
          </div>
          {mode === "manual" && <p className="text-xs text-muted">By hand: roll Initiative here, or roll your own dice and type it in its box. Change HP and conditions on each token (tap it on the map).</p>}
          {mode === "free" && <p className="text-xs text-muted">Map and turns only: roll Initiative here, or roll your own dice and type it in its box. Use your sheets for everything else.</p>}

          {isDm && !!combat.pending?.length && <PendingList campaignId={campaignId} combat={combat} onChanged={onChanged} />}

          {isDm && (
            <button
              disabled={pending}
              className="self-start text-xs text-muted hover:text-danger"
              onClick={() => {
                if (confirm("End combat for everyone?")) run(() => endCombat(campaignId));
              }}
            >
              End combat
            </button>
          )}
        </>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}

function InitiativeBox({ value, editable, onSet }: { value: number | null; editable: boolean; onSet: (v: number) => void }) {
  const [text, setText] = useState<string>();
  if (!editable) return <span className="w-10 shrink-0 text-center font-display text-lg font-bold">{value ?? "–"}</span>;
  return (
    <input
      inputMode="numeric"
      aria-label="Initiative"
      value={text ?? (value === null ? "" : String(value))}
      placeholder="–"
      onChange={(e) => setText(e.target.value.replace(/[^\d-]/g, ""))}
      onBlur={() => {
        if (text !== undefined && text !== "" && Number(text) !== value) onSet(Number(text));
        setText(undefined);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      className="w-10 shrink-0 rounded border border-border bg-surface-2 py-0.5 text-center font-display text-lg font-bold focus:border-accent focus:outline-none"
    />
  );
}

function ModePicker({ campaignId, mode, onChanged }: { campaignId: string; mode: CombatMode; onChanged: () => void }) {
  const [pending, start] = useTransition();
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-sm font-semibold">How combat works</legend>
      {COMBAT_MODES.map((m) => (
        <label key={m} className={`flex cursor-pointer gap-2 rounded-lg border p-2 text-sm ${mode === m ? "border-accent bg-accent/10" : "border-border"}`}>
          <input
            type="radio"
            name="combat-mode"
            checked={mode === m}
            disabled={pending}
            onChange={() =>
              start(async () => {
                await setMode(campaignId, m);
                onChanged();
              })
            }
            className="mt-1"
          />
          <span>
            <span className="font-semibold">{MODE_LABELS[m].name}</span>
            <span className="block text-xs text-muted">{MODE_LABELS[m].detail}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function StartCombat({ campaignId, map, onChanged }: { campaignId: string; map: MapView; onChanged: () => void }) {
  const candidates = map.tokens.filter((t) => !isDown(t));
  const [picked, setPicked] = useState<Set<string>>(() => new Set(candidates.filter((t) => !t.hidden).map((t) => t.id)));
  const [surprised, setSurprised] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const flip = (set: Set<string>, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };
  if (!candidates.length) return <p className="text-sm text-muted">Put some tokens on this map first (DM tools → Add token or Add monsters).</p>;
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">Start combat on “{map.name}”</h3>
      <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto">
        {candidates.map((t) => (
          <li key={t.id} className="flex items-center gap-2 text-sm">
            <label className="flex flex-1 items-center gap-2">
              <input type="checkbox" checked={picked.has(t.id)} onChange={() => setPicked((s) => flip(s, t.id))} />
              <span className="h-3 w-3 rounded-full" style={{ background: t.color }} />
              <span className="truncate">{t.name}</span>
              {t.hidden && <span className="text-[10px] text-muted">hidden</span>}
            </label>
            <label className="flex items-center gap-1 text-xs text-muted" title="Surprised: Disadvantage on Initiative">
              <input type="checkbox" checked={surprised.has(t.id)} onChange={() => setSurprised((s) => flip(s, t.id))} />
              surprised
            </label>
          </li>
        ))}
      </ul>
      <button
        disabled={pending || !picked.size}
        className={`${button} self-start`}
        onClick={() =>
          start(async () => {
            const r = await startCombat(campaignId, { mapId: map.id, tokenIds: [...picked], surprised: [...surprised].filter((id) => picked.has(id)) });
            setError(r.ok ? undefined : r.error);
            onChanged();
          })
        }
      >
        Start combat ({picked.size})
      </button>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}

export function PendingList({ campaignId, combat, onChanged }: { campaignId: string; combat: CombatView; onChanged: () => void }) {
  const [amounts, setAmounts] = useState<Record<string, Record<string, string>>>({});
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">Waiting for you to apply</h3>
      {combat.pending!.map((p) => (
        <div key={p.id} className="rounded-lg border border-accent/60 bg-accent/5 p-2 text-sm">
          <div className="font-semibold">{p.title}</div>
          <ul className="mt-1 flex flex-col gap-1">
            {p.targets.map((t) => (
              <li key={t.tokenId} className="flex flex-wrap items-center gap-2">
                <span className="min-w-0 flex-1 truncate">
                  {t.name} {t.heal ? "regains" : "takes"}
                  {t.crit && <span className="text-accent"> (critical)</span>}
                </span>
                <input
                  inputMode="numeric"
                  aria-label={`Amount for ${t.name}`}
                  value={amounts[p.id]?.[t.tokenId] ?? String(t.amount)}
                  onChange={(e) => setAmounts((a) => ({ ...a, [p.id]: { ...a[p.id], [t.tokenId]: e.target.value.replace(/\D/g, "") } }))}
                  className={`${inputBase} w-16 px-2 py-1 text-center`}
                />
                <span className="w-full text-xs text-muted">{t.lines.join(" + ")}</span>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex gap-2">
            <button
              disabled={pending}
              className={button}
              onClick={() =>
                start(async () => {
                  const changed = Object.fromEntries(Object.entries(amounts[p.id] ?? {}).map(([k, v]) => [k, Number(v || 0)]));
                  const r = await applyPending(campaignId, { id: p.id, amounts: changed });
                  setError(r.ok ? undefined : r.error);
                  onChanged();
                })
              }
            >
              Apply
            </button>
            <button
              disabled={pending}
              className={quiet}
              onClick={() =>
                start(async () => {
                  const r = await cancelPending(campaignId, p.id);
                  setError(r.ok ? undefined : r.error);
                  onChanged();
                })
              }
            >
              Cancel
            </button>
          </div>
        </div>
      ))}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </section>
  );
}
