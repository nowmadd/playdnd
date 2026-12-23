"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { sendToTable } from "@/app/campaigns/actions";
import { adjustHp, castSpell, changeSheet, concentrationCheck, deathSaveRoll, dismissPrompt, nextTurn, rollForInitiative, setInitiative } from "@/app/campaigns/combatActions";
import { SpellInfo } from "@/components/SpellInfo";
import { getSpell } from "@/lib/rules/spells";
import { inputBase } from "@/components/wizard/ui";
import { appRolls, type CombatMode } from "@/lib/vtt/combat";
import type { MapToken } from "@/lib/vtt/map";
import type { PartyCard, TableEvent } from "@/lib/vtt/table";
import type { Targeting } from "./TokenPanel";
import { checkButton, saveButton } from "./rollButtons";
import { attackRolls, effectRolls, type ChatRoll, type RollChoice } from "@/lib/vtt/manualRolls";
import { RollChoiceChips, useChatRolls } from "./ChatRolls";

export const SHEET_STATES = ["open", "min", "hidden"] as const;
export type SheetState = (typeof SHEET_STATES)[number];

type Done = { ok: boolean; error?: string };
const iconButton = "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-foreground";
const signed = (n: number) => (n >= 0 ? `+${n}` : String(n));
const USE_SHORT = { action: "Action", bonus: "Bonus", reaction: "Reaction" } as const;
const LATER_TEXT = { action: "Action", bonus: "Bonus Action", free: "on a hit" } as const;

type CardAttack = PartyCard["attacks"][number];

/** "+5 · 2d12 Lightning", "DC 13 DEX · 8d6 Fire", or just the damage when it always hits. */
function attackDetail(a: CardAttack): string {
  const how = a.auto ? a.damage : a.save ? `DC ${a.save.dc} ${a.save.ability.toUpperCase()} · ${a.damage}` : `${signed(a.bonus ?? 0)} · ${a.damage}`;
  return a.later ? `${how} · ${LATER_TEXT[a.later]}` : how;
}

/** By hand and Map and turns only: an attack's or spell's dice, to roll in chat. */
const isAttackRoll = (a: CardAttack) => a.bonus !== undefined && !a.save && !a.auto;
const chatRollsFor = (a: CardAttack, who: string, choice: RollChoice, crit = false): ChatRoll[] =>
  isAttackRoll(a) ? attackRolls(who, a.name, a.bonus!, a.damage, choice, crit) : effectRolls(who, a.name, a.damage, a.save);

/** Attacks roll against one target; saves and damage that always lands pick one or more. */
const targetingFor = (a: CardAttack, tokenId: string): Targeting =>
  a.save || a.auto ? { kind: "save", source: tokenId, action: a.name, label: a.name, targets: [] } : { kind: "attack", attacker: tokenId, attack: a.name, label: a.name };

/**
 * The player's own character on the game screen: the numbers needed every turn, kept small.
 * Minimize it to one line, or hide it (a small tab brings it back). Each device remembers the choice.
 */
export function MySheet({
  campaignId,
  card,
  token,
  mode,
  myTurn,
  inFight,
  state,
  setState,
  onChanged,
  onTarget,
  onFullSheet,
  onRolled,
  initiative,
  prompts = [],
  names = () => "?",
}: {
  campaignId: string;
  card: PartyCard;
  /** The character's token on the map shown, if any (attacks and HP changes need it). */
  token?: MapToken;
  mode: CombatMode;
  myTurn: boolean;
  inFight: boolean;
  state: SheetState;
  setState: (s: SheetState) => void;
  onChanged: () => void;
  onTarget: (t: Targeting) => void;
  onFullSheet: () => void;
  /** A roll made here, to show in the log at once. */
  onRolled: (e: TableEvent) => void;
  /** This character's place in the fight: null until Initiative is rolled; undefined when not in one. */
  initiative?: number | null;
  /** Opportunity Attacks this character may take now. */
  prompts?: { id: string; target: string }[];
  names?: (tokenId: string) => string;
}) {
  const [tab, setTab] = useState<"main" | "spells">("main");
  const [error, setError] = useState<string>();
  const [amount, setAmount] = useState("");
  const [pending, start] = useTransition();
  // By hand and Map and turns only: attack and spell buttons roll their dice into the chat.
  const chat = useChatRolls(campaignId, onChanged);
  const [choice, setChoice] = useState<RollChoice>();
  const run = (fn: () => Promise<Done>) =>
    start(async () => {
      const r = await fn();
      setError(r.ok ? undefined : r.error);
      onChanged();
    });

  const needsAnswer = prompts.length > 0 || !!card.concentrationSave;
  if (state === "hidden") {
    return (
      <button onClick={() => setState("open")} aria-label="Show my character" className={`rounded-xl border bg-surface/90 px-3 py-2 text-sm font-semibold shadow-lg backdrop-blur hover:border-accent ${myTurn || initiative === null || needsAnswer ? "animate-pulse border-accent" : "border-border"}`}>
        ☺ {card.name.split(" ")[0]}
        {myTurn && <span className="ml-1 text-accent">· your turn</span>}
        {initiative === null && <span className="ml-1 text-accent">· roll Initiative</span>}
        {prompts.length > 0 && <span className="ml-1 text-accent">· Opportunity Attack?</span>}
        {card.concentrationSave && <span className="ml-1 text-accent">· Concentration save</span>}
      </button>
    );
  }

  const pct = card.maxHp ? Math.max(0, Math.min(100, (card.hp / card.maxHp) * 100)) : 0;
  const color = card.dead ? "bg-border" : pct > 50 ? "bg-success" : pct > 25 ? "bg-accent" : "bg-danger";
  const hpLabel = card.dead ? "Dead" : card.hp === 0 ? (card.stable ? "Stable" : "Dying") : `${card.hp}/${card.maxHp}`;
  const head = (
    <div className="flex items-center gap-2">
      <button onClick={() => setState(state === "open" ? "min" : "open")} className="flex min-w-0 flex-1 items-center gap-2 text-left" aria-expanded={state === "open"} aria-label={state === "open" ? "Minimize my character" : "Expand my character"}>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-2 font-display font-bold ${card.dead ? "opacity-50" : ""}`}>{card.name.slice(0, 1).toUpperCase()}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate font-semibold">{card.name}</span>
            <span className="shrink-0 text-xs text-muted">AC {card.armorClass}</span>
          </span>
          <span className="mt-0.5 block h-2 overflow-hidden rounded-full bg-black/50">
            <span className={`block h-full ${color}`} style={{ width: `${pct}%` }} />
          </span>
          <span className="flex justify-between text-[11px] leading-tight">
            <span className={`truncate ${myTurn ? "font-semibold text-accent" : "text-muted"}`}>
              {myTurn ? "Your turn!" : card.conditions.join(", ")}
              {!myTurn && card.slots.length > 0 && (
                <span title="Spell slots left">
                  {card.conditions.length ? " · " : ""}
                  {card.slots.map((k) => `${k.pact ? "P" : "L"}${k.level} ${k.count - k.used}/${k.count}`).join(" ")}
                </span>
              )}
            </span>
            <span>
              {hpLabel} HP
              {card.tempHp > 0 && <span className="text-accent"> +{card.tempHp}</span>}
            </span>
          </span>
        </span>
      </button>
      <button onClick={() => setState(state === "open" ? "min" : "open")} className={iconButton} aria-label={state === "open" ? "Minimize" : "Expand"} title={state === "open" ? "Minimize" : "Expand"}>
        {state === "open" ? "▾" : "▴"}
      </button>
      <button onClick={() => setState("hidden")} className={iconButton} aria-label="Hide my character" title="Hide">
        ✕
      </button>
    </div>
  );

  const urgent = (
    <Urgent campaignId={campaignId} card={card} token={token} mode={mode} myTurn={myTurn} inFight={inFight} prompts={prompts} names={names} pending={pending} run={run} onTarget={onTarget} />
  );

  if (state === "min") {
    return (
      <div className={`flex flex-col gap-2 rounded-xl border bg-surface/95 p-2 shadow-2xl backdrop-blur ${myTurn || initiative === null || needsAnswer ? "border-accent" : "border-border"}`}>
        {head}
        {urgent}
        {initiative === null && token && <InitiativePrompt campaignId={campaignId} card={card} tokenId={token.id} manual={!appRolls(mode)} pending={pending} run={run} />}
      </div>
    );
  }

  const n = Number(amount);
  const rolling = appRolls(mode) && !!token;
  // Map and turns only: no turn rules, so nothing waits for your turn here.
  const ruled = inFight && mode !== "free";
  // Weapons and cantrips; a leveled spell only for its later uses while it lasts (Witch Bolt's bolt).
  const attacks = card.attacks.filter((a) => !a.spell || (a.later && card.concentration === a.spell)).slice(0, 10);
  return (
    <div className={`flex max-h-[44dvh] flex-col gap-2 overflow-y-auto rounded-xl border bg-surface/95 p-2 text-sm shadow-2xl backdrop-blur ${myTurn ? "border-accent" : "border-border"}`}>
      {head}
      {urgent}

      {initiative === null && token && <InitiativePrompt campaignId={campaignId} card={card} tokenId={token.id} manual={!appRolls(mode)} pending={pending} run={run} />}

      {card.spells.length > 0 && (
        <div className="flex gap-1 border-b border-border text-xs" role="tablist">
          {(["main", "spells"] as const).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`border-b-2 px-2 py-1 ${tab === t ? "border-accent text-foreground" : "border-transparent text-muted"}`}>
              {t === "main" ? "Combat" : `Spells (${card.spells.length})`}
            </button>
          ))}
        </div>
      )}

      {tab === "spells" && card.spells.length > 0 ? (
        <SpellList campaignId={campaignId} card={card} token={token} rolling={rolling} chatRolls={!appRolls(mode)} onChanged={onChanged} onTarget={onTarget} />
      ) : (
      <>
      {token && !card.dead && (
        <div className="flex items-center gap-1">
          <input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} placeholder="HP" aria-label="Amount of HP" className={`${inputBase} w-14 px-2 py-1 text-center text-sm`} />
          {(["damage", "heal", "temp"] as const).map((kind) => (
            <button
              key={kind}
              disabled={pending || !n}
              onClick={() => {
                run(() => adjustHp(campaignId, { tokenId: token.id, kind, amount: n }));
                setAmount("");
              }}
              className="rounded-md border border-border px-2 py-1 text-xs hover:border-accent disabled:opacity-50"
            >
              {kind === "damage" ? "Damage" : kind === "heal" ? "Heal" : "Temp"}
            </button>
          ))}
        </div>
      )}


      <dl className="grid grid-cols-4 gap-1 text-center text-xs">
        <Box label="Init" value={typeof initiative === "number" ? `${initiative}` : signed(card.initiative)} title={typeof initiative === "number" ? `Your Initiative this fight (modifier ${signed(card.initiative)})` : "Initiative modifier"} />
        <Box label="Speed" value={inFight && card.movementLeft !== card.speed ? `${card.movementLeft}/${card.speed}` : `${card.speed}`} />
        <Box label="Perc." value={String(card.passivePerception)} title="Passive Perception" />
        <Box label="Spell DC" value={card.spellDc ? String(card.spellDc) : "–"} />
      </dl>

      <Abilities campaignId={campaignId} card={card} onRolled={onRolled} />

      {(card.concentration || card.exhaustion > 0 || card.conditions.length > 0) && (
        <div className="flex flex-wrap gap-1 text-xs">
          {card.concentration && <span className="rounded-full border border-accent/60 px-2 py-0.5 text-accent">Concentrating: {card.concentration}</span>}
          {card.exhaustion > 0 && <span className="rounded-full border border-danger/50 px-2 py-0.5 text-danger">Exhaustion {card.exhaustion}</span>}
          {card.conditions.map((c) => (
            <span key={c} className="rounded-full border border-danger/50 px-2 py-0.5 text-danger">{c}</span>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1">
        {(["action", "bonus", "reaction"] as const).map((flag) => {
          const used = card.turn[flag];
          return (
            <button
              key={flag}
              disabled={pending}
              aria-pressed={used}
              title={used ? "Used (tap to undo)" : "Available (tap when used)"}
              onClick={() => run(() => changeSheet(campaignId, { op: "turn", characterId: card.characterId, flag }))}
              className={`rounded-md px-2 py-1 text-xs font-semibold ${used ? "bg-surface-2 text-muted line-through" : "border border-accent/60 text-foreground"}`}
            >
              {flag === "action" ? "Action" : flag === "bonus" ? "Bonus" : "Reaction"}
            </button>
          );
        })}
        <button
          disabled={pending}
          aria-pressed={card.heroicInspiration}
          title="Heroic Inspiration: reroll any die you just rolled"
          onClick={() => run(() => changeSheet(campaignId, { op: "inspiration", characterId: card.characterId }))}
          className={`rounded-md px-2 py-1 text-xs font-semibold ${card.heroicInspiration ? "bg-accent text-background" : "border border-border text-muted"}`}
        >
          ★ Inspiration
        </button>
        {myTurn && (
          <button disabled={pending} onClick={() => run(() => nextTurn(campaignId))} className="ml-auto rounded-md bg-accent px-2.5 py-1 text-xs font-semibold text-background">
            End my turn
          </button>
        )}
      </div>

      {ruled && myTurn && !card.dead && card.hp > 0 && (
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Actions anyone can take">
          {(["dash", "disengage", "dodge"] as const).map((act) => {
            const on = act === "dodge" ? card.dodging : card.turn[act];
            return (
              <button
                key={act}
                disabled={pending || card.turn.action}
                title={{ dash: "Extra movement equal to your Speed this turn", disengage: "Your movement doesn't provoke Opportunity Attacks this turn", dodge: "Attacks against you have Disadvantage and you have Advantage on Dexterity saves until your next turn" }[act]}
                onClick={() => run(() => changeSheet(campaignId, { op: "act", characterId: card.characterId, act }))}
                className={`rounded-md px-2 py-1 text-xs ${on ? "bg-accent/20 font-semibold text-accent" : "border border-border hover:border-accent disabled:opacity-50"}`}
              >
                {on ? { dash: "Dashing", disengage: "Disengaged", dodge: "Dodging" }[act] : { dash: "Dash", disengage: "Disengage", dodge: "Dodge" }[act]}
              </button>
            );
          })}
          <span className="text-[11px] text-muted">each takes your Action</span>
        </div>
      )}
      {card.dodging && !(inFight && myTurn) && <p className="text-xs text-accent">Dodging until the start of your next turn.</p>}

      {card.features.length > 0 && !card.dead && (
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Features">
          {card.features.map((ft) => {
            const busy = ruled && ft.use && ft.use !== "reaction" && (!myTurn || card.turn[ft.use]);
            return (
              <button
                key={ft.name}
                disabled={pending || ft.left <= 0 || !!busy}
                title={ft.value}
                onClick={() => run(() => changeSheet(campaignId, { op: "feature", characterId: card.characterId, name: ft.name }))}
                className="rounded-md border border-border px-2 py-1 text-xs hover:border-accent disabled:opacity-50"
              >
                <span className="font-semibold">{ft.name}</span>
                <span className="ml-1 text-muted">{ft.use ? `${USE_SHORT[ft.use]} · ` : ""}{ft.left}/{ft.uses}</span>
              </button>
            );
          })}
        </div>
      )}

      {card.slots.length > 0 && <SlotRows campaignId={campaignId} card={card} pending={pending} run={run} />}

      {attacks.length > 0 && (
        <div className="flex flex-col gap-1">
          {attacks.map((a) => {
            const detail = attackDetail(a);
            const body = (
              <>
                <span className="truncate font-semibold">{a.name}</span>
                <span className="shrink-0 text-xs text-muted">{detail}</span>
              </>
            );
            return rolling ? (
              <button
                key={a.name}
                title={a.note}
                onClick={() => onTarget(targetingFor(a, token!.id))}
                className="flex items-baseline justify-between gap-2 rounded-md border border-border px-2 py-1 text-left hover:border-accent"
              >
                {body}
              </button>
            ) : appRolls(mode) ? (
              <div key={a.name} className="flex items-baseline justify-between gap-2 px-2 py-0.5">
                {body}
              </div>
            ) : (
              <div key={a.name} className="flex gap-1">
                <button disabled={chat.pending} title={a.note} onClick={() => (token && isAttackRoll(a) ? onTarget(targetingFor(a, token.id)) : chat.post(chatRollsFor(a, card.name, choice)))} className="flex min-w-0 flex-1 items-baseline justify-between gap-2 rounded-md border border-border px-2 py-1 text-left hover:border-accent disabled:opacity-50">
                  {body}
                </button>
                {isAttackRoll(a) && !token && (
                  <button disabled={chat.pending} onClick={() => chat.post(chatRollsFor(a, card.name, choice, true))} title="Critical hit: roll the damage dice twice" className="shrink-0 rounded-md border border-border px-2 text-xs hover:border-accent disabled:opacity-50">
                    Crit
                  </button>
                )}
              </div>
            );
          })}
          {!appRolls(mode) && (
            <>
              {!token && <RollChoiceChips value={choice} onChange={setChoice} />}
              <p className="text-xs text-muted">{token ? "Tap an attack, then its target (or none): the chat says Hit or Miss. Change HP on the tokens." : "Tap to roll its dice in chat for everyone; then change HP on the tokens."}</p>
            </>
          )}
          {chat.error && <p role="alert" className="text-xs text-danger">{chat.error}</p>}
          {appRolls(mode) && !token && <p className="text-xs text-muted">Put your token on the map to roll attacks here.</p>}
        </div>
      )}
      </>
      )}

      <div className="flex items-center gap-3">
        <button onClick={onFullSheet} className="text-xs font-semibold text-accent hover:underline">
          Full sheet ⤢
        </button>
        <Link href={`/characters/${card.characterId}`} className="text-xs text-muted hover:text-foreground">
          Open in its own page
        </Link>
      </div>
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    </div>
  );
}

/** What needs an answer now: a Concentration save, a Death Saving Throw, an Opportunity Attack. */
function Urgent({
  campaignId,
  card,
  token,
  mode,
  myTurn,
  inFight,
  prompts,
  names,
  pending,
  run,
  onTarget,
}: {
  campaignId: string;
  card: PartyCard;
  token?: MapToken;
  mode: CombatMode;
  myTurn: boolean;
  inFight: boolean;
  prompts: { id: string; target: string }[];
  names: (tokenId: string) => string;
  pending: boolean;
  run: (fn: () => Promise<Done>) => void;
  onTarget: (t: Targeting) => void;
}) {
  const dying = card.hp === 0 && !card.dead && !card.stable;
  const melee = card.attacks.filter((a) => !a.save && a.bonus !== undefined && !/^\d+\/\d+ ft/.test(a.range ?? "")).slice(0, 4);
  const ruled = inFight && mode !== "free";
  const canRollDeath = !ruled || (myTurn && !card.turn.deathSave);
  if (!dying && !card.concentrationSave && !prompts.length) return null;
  return (
    <div className="flex flex-col gap-1.5">
      {card.concentrationSave && (
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-accent bg-accent/10 p-2 text-xs">
          <span className="w-full">
            Damage taken: make a <b>DC {card.concentrationSave} Constitution save</b> to keep Concentration on {card.concentration}.
          </span>
          <button disabled={pending} onClick={() => run(() => concentrationCheck(campaignId, card.characterId, "roll"))} className="rounded-md bg-accent px-2.5 py-1 font-semibold text-background disabled:opacity-50">
            Roll the save
          </button>
          <span className="text-muted">or rolled at the table:</span>
          <button disabled={pending} onClick={() => run(() => concentrationCheck(campaignId, card.characterId, "kept"))} className="rounded-md border border-border px-2 py-1 hover:border-accent">
            Kept
          </button>
          <button disabled={pending} onClick={() => run(() => concentrationCheck(campaignId, card.characterId, "lost"))} className="rounded-md border border-border px-2 py-1 hover:border-danger">
            Lost
          </button>
        </div>
      )}
      {dying && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-danger bg-danger/10 p-2 text-xs">
          <span>
            Dying. Death saves: <span className="text-success">{"✓".repeat(card.deathSaves.successes) || "–"}</span> <span className="text-danger">{"✗".repeat(card.deathSaves.failures) || "–"}</span>
          </span>
          <button disabled={pending || !canRollDeath} onClick={() => run(() => deathSaveRoll(campaignId, card.characterId))} className="rounded-md bg-danger px-2.5 py-1 font-semibold text-background disabled:opacity-50">
            Roll Death Save
          </button>
          {ruled && !canRollDeath && <span className="text-muted">{card.turn.deathSave ? "Rolled this turn." : "Roll at the start of your turn."}</span>}
          {inFight && appRolls(mode) && <span className="w-full text-muted">The app rolls it for you when your turn starts.</span>}
        </div>
      )}
      {prompts.map((p) => (
        <div key={p.id} className="flex flex-wrap items-center gap-1 rounded-lg border border-accent bg-accent/10 p-2 text-xs">
          <span className="w-full">
            <b>{names(p.target)}</b> is leaving your reach. Opportunity Attack with your Reaction?
          </span>
          {appRolls(mode) && token
            ? melee.map((a) => (
                <button key={a.name} onClick={() => onTarget({ kind: "attack", attacker: token.id, attack: a.name, label: `Opportunity Attack: ${a.name}`, target: p.target })} className="rounded-md bg-accent px-2.5 py-1 font-semibold text-background">
                  {a.name}
                </button>
              ))
            : <span className="text-muted">Roll it at the table and mark your Reaction.</span>}
          <button disabled={pending} onClick={() => run(() => dismissPrompt(campaignId, p.id))} className="rounded-md border border-border px-2 py-1 hover:border-accent">
            Let it go
          </button>
        </div>
      ))}
    </div>
  );
}

function Box({ label, value, title }: { label: string; value: string; title?: string }) {
  return (
    <div className="rounded-md bg-surface-2/60 px-1 py-1" title={title}>
      <dt className="text-[10px] text-muted">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

/** The character's spells by level: tap a name for its rules, Cast to spend a slot (and start Concentration). */
function SpellList({ campaignId, card, token, rolling, chatRolls, onChanged, onTarget }: { campaignId: string; card: PartyCard; token?: MapToken; rolling: boolean; chatRolls: boolean; onChanged: () => void; onTarget: (t: Targeting) => void }) {
  const [casting, setCasting] = useState<string>();
  const chat = useChatRolls(campaignId, onChanged);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  const [pending, start] = useTransition();
  const spells = card.spells.flatMap((k) => {
    const sp = getSpell(k.id);
    return sp ? [{ ...k, sp }] : [];
  });
  const levels = [...new Set(spells.map((k) => k.sp.level))];
  const cast = (spellId: string, name: string, slot?: string) =>
    start(async () => {
      const r = await castSpell(campaignId, { characterId: card.characterId, spellId, slot });
      setMessage(r.ok ? { ok: true, text: r.text } : { ok: false, text: r.error });
      setCasting(undefined);
      onChanged();
      // A spell that attacks or forces a save goes on to picking targets; with a choice (a damage type,
      // an attack and an explosion), its buttons below pick.
      const rolls = r.ok && rolling && token ? card.attacks.filter((a) => (a.name === name || a.spell === name) && !a.later) : [];
      if (rolls.length === 1 && token) onTarget(targetingFor(rolls[0], token.id));
      else if (rolls.length > 1 && r.ok) setMessage({ ok: true, text: `${r.text} Pick how it hits below.` });
      // By hand: casting rolls its dice in chat (or says to pick which, when it has several).
      if (r.ok && chatRolls) {
        const mine = card.attacks.filter((a) => (a.name === name || a.spell === name) && !a.later);
        if (mine.length === 1 && token && isAttackRoll(mine[0])) onTarget(targetingFor(mine[0], token.id));
        else if (mine.length === 1) chat.post(chatRollsFor(mine[0], card.name, undefined));
        else if (mine.length > 1) setMessage({ ok: true, text: `${r.text} Roll how it hits below.` });
      }
    });

  return (
    <div className="flex flex-col gap-2">
      {levels.map((lv) => (
        <div key={lv}>
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wide text-muted">
            <span>{lv === 0 ? "Cantrips" : `Level ${lv}`}</span>
            {lv > 0 && (
              <span className="normal-case tracking-normal">
                {card.slots.filter((s) => s.level === lv).map((s) => `${s.count - s.used}/${s.count} ${s.pact ? "pact " : ""}slots`).join(" · ")}
              </span>
            )}
          </div>
          <ul className="mt-0.5 flex flex-col gap-1">
            {spells.filter((k) => k.sp.level === lv).map((k) => {
              const open = casting === k.id;
              const slots = card.slots.filter((s) => s.level >= k.sp.level && s.used < s.count);
              const free = /without a slot|free cast/i.test(k.note ?? "");
              return (
                <li key={k.id} className="rounded-md border border-border px-2 py-1">
                  <div className="flex items-center gap-2">
                    <SpellInfo id={k.id} className="min-w-0 flex-1 text-left">
                      <span className="block truncate font-semibold">
                        {k.sp.name}
                        {k.sp.concentration && <span className="ml-1 text-[10px] font-normal text-muted">(C)</span>}
                        {k.sp.ritual && <span className="ml-1 text-[10px] font-normal text-muted">(R)</span>}
                      </span>
                      <span className="block truncate text-[11px] text-muted">
                        {k.sp.castingTime} · {k.sp.range}
                        {k.note ? ` · ${k.note}` : ""}
                      </span>
                    </SpellInfo>
                    <button
                      disabled={pending}
                      onClick={() => (k.sp.level === 0 ? cast(k.id, k.sp.name) : setCasting(open ? undefined : k.id))}
                      className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold ${open ? "bg-surface-2" : "bg-accent text-background"} disabled:opacity-50`}
                    >
                      {open ? "Close" : "Cast"}
                    </button>
                  </div>
                  {k.sp.level > 0 && ((rolling && token) || chatRolls) && (() => {
                    const rolls = card.attacks.filter((a) => a.spell === k.sp.name && (!a.later || a.later === "free" || card.concentration === k.sp.name));
                    return rolls.length > 0 ? (
                      <div className="mt-1 flex flex-wrap gap-1 text-xs">
                        {rolls.map((a) => (
                          <button key={a.name} title={a.note} disabled={chat.pending} onClick={() => (token && (rolling || isAttackRoll(a)) ? onTarget(targetingFor(a, token.id)) : chat.post(chatRollsFor(a, card.name, undefined)))} className="rounded-md border border-border px-2 py-0.5 hover:border-accent disabled:opacity-50">
                            {a.name === k.sp.name ? "Roll" : a.name.slice(k.sp.name.length + 2, -1)} <span className="text-muted">{attackDetail(a)}</span>
                          </button>
                        ))}
                      </div>
                    ) : null;
                  })()}
                  {open && (
                    <div className="mt-1 flex flex-wrap items-center gap-1 text-xs">
                      <span className="text-muted">Use:</span>
                      {slots.map((s) => (
                        <button key={s.key} disabled={pending} onClick={() => cast(k.id, k.sp.name, s.key)} className="rounded-md border border-accent/60 px-2 py-1 hover:bg-accent hover:text-background">
                          {s.pact ? `Pact slot (level ${s.level})` : `Level ${s.level} slot`}
                        </button>
                      ))}
                      {k.sp.ritual && (
                        <button disabled={pending} onClick={() => cast(k.id, k.sp.name, "ritual")} className="rounded-md border border-border px-2 py-1 hover:border-accent" title="Takes 10 minutes longer; no slot">
                          Ritual
                        </button>
                      )}
                      {free && (
                        <button disabled={pending} onClick={() => cast(k.id, k.sp.name, "free")} className="rounded-md border border-border px-2 py-1 hover:border-accent">
                          Free cast
                        </button>
                      )}
                      {!slots.length && !k.sp.ritual && !free && <span className="text-danger">No slots left for this spell.</span>}
                      {k.sp.concentration && card.concentration && card.concentration !== k.sp.name && <span className="w-full text-accent">Ends your Concentration on {card.concentration}.</span>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {message && <p role={message.ok ? "status" : "alert"} className={`text-xs ${message.ok ? "text-success" : "text-danger"}`}>{message.text}</p>}
      <p className="text-[10px] text-muted">Free casts from species and feats aren&apos;t counted here; track them on the full sheet.</p>
    </div>
  );
}

const ABILITY_LABEL = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" } as const;

/** Ability modifiers, with saving throws under them. Tap either to roll it for the table. */
function Abilities({ campaignId, card, onRolled }: { campaignId: string; card: PartyCard; onRolled: (e: TableEvent) => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const roll = (bonus: number, label: string) =>
    start(async () => {
      const r = await sendToTable(campaignId, { kind: "roll", text: `1d20${bonus ? signed(bonus) : ""}`, label: `${card.name.split(" ")[0]}: ${label}` });
      if (r.ok) onRolled(r.event);
      setError(r.ok ? undefined : r.error);
    });
  return (
    <div>
      <div className="grid grid-cols-6 gap-1 text-center">
        {card.abilities.map((a) => (
          <div key={a.ability} className="flex flex-col gap-1">
            <button disabled={pending} onClick={() => roll(a.mod, `${ABILITY_LABEL[a.ability]} check`)} title={`Roll a ${ABILITY_LABEL[a.ability]} check`} className={checkButton}>
              <span className="block text-[10px] font-semibold uppercase text-muted">{a.ability}</span>
              <span className="block text-sm font-bold leading-tight">{signed(a.mod)}</span>
            </button>
            <button
              disabled={pending}
              onClick={() => roll(a.save, `${ABILITY_LABEL[a.ability]} save`)}
              title={`Roll a ${ABILITY_LABEL[a.ability]} saving throw${a.proficient ? " (proficient)" : ""}`}
              className={`${saveButton} ${a.proficient ? "border-accent/70 font-semibold text-accent" : "border-border text-muted"}`}
            >
              save {signed(a.save)}
              {a.proficient ? " •" : ""}
            </button>
          </div>
        ))}
      </div>
      <p className="mt-1 text-[10px] text-muted">Tap a box to roll a check, or a save button to roll the save. • = proficient.</p>
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    </div>
  );
}

/** Spell slots by level: a filled dot is a slot left. Tap one to spend it, tap a spent one to get it back. */
function SlotRows({ campaignId, card, pending, run }: { campaignId: string; card: PartyCard; pending: boolean; run: (fn: () => Promise<Done>) => void }) {
  return (
    <div className="rounded-md bg-surface-2/40 px-2 py-1.5">
      <div className="flex items-baseline justify-between text-[11px] uppercase tracking-wide text-muted">
        <span>Spell slots</span>
        <span className="normal-case tracking-normal">tap to spend · tap again to undo</span>
      </div>
      <ul className="mt-1 flex flex-col gap-1">
        {card.slots.map((s) => (
          <li key={s.key} className="flex items-center gap-2 text-xs">
            <span className="w-16 shrink-0 text-muted">{s.pact ? `Pact (lv ${s.level})` : `Level ${s.level}`}</span>
            <span className="flex flex-wrap gap-1">
              {Array.from({ length: s.count }, (_, i) => {
                const spent = i >= s.count - s.used;
                return (
                  <button
                    key={i}
                    disabled={pending}
                    aria-label={`${spent ? "Get back" : "Spend"} a ${s.pact ? "Pact Magic" : `level ${s.level}`} slot`}
                    onClick={() => run(() => changeSheet(campaignId, { op: "slot", characterId: card.characterId, key: s.key, delta: spent ? -1 : 1 }))}
                    className={`h-5 w-5 rounded-full border-2 ${spent ? "border-border bg-transparent" : "border-accent bg-accent"}`}
                  />
                );
              })}
            </span>
            <span className={`ml-auto font-semibold ${s.used >= s.count ? "text-danger" : ""}`}>
              {s.count - s.used}/{s.count}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-[10px] text-muted">{card.slots.some((s) => s.pact) ? "Pact slots come back on a Short or Long Rest; others on a Long Rest." : "Slots come back on a Long Rest."}</p>
    </div>
  );
}

/** A fight started and this character has no Initiative yet: roll it (or, By hand, type the roll in). */
function InitiativePrompt({ campaignId, card, tokenId, manual, pending, run }: { campaignId: string; card: PartyCard; tokenId: string; manual: boolean; pending: boolean; run: (fn: () => Promise<Done>) => void }) {
  const [value, setValue] = useState("");
  const roll = (
    <button disabled={pending} onClick={() => run(() => rollForInitiative(campaignId, [tokenId]))} className="animate-pulse rounded-lg bg-accent px-3 py-2 text-sm font-bold text-background disabled:animate-none disabled:opacity-60">
      🎲 Roll Initiative ({signed(card.initiative)})
    </button>
  );
  if (!manual) return roll;
  // Rolling real dice: type the total in, or let the app roll.
  return (
    <div className="flex flex-col gap-1">
      {roll}
      <form
        className="flex flex-wrap items-center gap-2 rounded-lg border border-accent p-2 text-xs"
        onSubmit={(e) => {
          e.preventDefault();
          if (value) run(() => setInitiative(campaignId, tokenId, Number(value)));
        }}
      >
        <span>Or roll d20 {signed(card.initiative)} yourself and type the total:</span>
        <input inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/[^\d-]/g, ""))} aria-label="Your Initiative" className={`${inputBase} w-14 px-2 py-1 text-center`} />
        <button disabled={pending || !value} className="rounded-md bg-accent px-2 py-1 font-semibold text-background disabled:opacity-50">Set</button>
      </form>
    </div>
  );
}
