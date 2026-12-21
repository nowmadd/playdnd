"use client";

import { useMemo, useState, useTransition } from "react";
import { changePreparedSpells, swapCantrip } from "@/app/characters/actions";
import type { EffectiveInput } from "@/lib/character/advancement";
import { castingFor, castingKey, checkCantripSwap, checkPreparedChange, newlyPrepared, prepareAllowance, preparedCount, prepareOptions, prepareRule } from "@/lib/character/prepare";
import { getClass, getSpell, spellsFor } from "@/lib/rules";
import type { PlayState } from "@/lib/character/play";
import { usePlay } from "../play/PlayContext";
import { SpellInfo } from "../SpellInfo";

/**
 * Change prepared spells when the rules allow it: Clerics, Druids and Wizards after a Long Rest
 * (any number), Paladins and Rangers after a Long Rest (one spell), Bards, Sorcerers and Warlocks
 * when they gain a level (one spell). Wizards also swap one spell after a Short Rest from level 5
 * (Memorize Spell) and one cantrip after a Long Rest. The server checks the same rules before saving.
 */
export function PrepareSpells({ character, level, characterId, multiclass = false }: { character: EffectiveInput; level: number; characterId?: string; multiclass?: boolean }) {
  const { play, editable, update, enqueue } = usePlay();
  const cls = getClass(character.classId);
  const key = castingKey(character);
  const rule = prepareRule(key);
  const casting = castingFor(key);
  const current = useMemo(() => character.spells?.prepared ?? [], [character.spells?.prepared]);
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<string[]>(current);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  if (!rule || !cls || !casting) return null;

  // A multiclass character prepares each class's spells separately: one class done doesn't close the others.
  const reason = play.prepareDone?.includes(character.classId) ? undefined : play.prepare;
  const allowance = prepareAllowance(character, level, reason);
  const open = !!characterId && editable && !("error" in allowance);
  const swaps = "error" in allowance ? rule.swaps : allowance.swaps;
  const how = rule.swaps === "any" ? "change any of their prepared spells" : "replace one prepared spell";
  const from = rule.from === "spellbook" ? "with others from their spellbook" : `with other ${casting.list} spells`;
  const extras = [
    rule.shortRestSwapLevel && level >= rule.shortRestSwapLevel ? "After a Short Rest, they can replace one (Memorize Spell)." : "",
    rule.cantripSwap ? "After a Long Rest, they can also replace one cantrip." : "",
  ].filter(Boolean).join(" ");
  const ruleText = `${cls.name}s ${how} ${from} ${rule.when === "longRest" ? "when they finish a Long Rest" : "when they gain a level"}. ${extras}`.trim();
  const heading = reason === "levelUp" ? "You gained a level" : reason === "shortRest" ? "You finished a Short Rest" : "You finished a Long Rest";
  const canSwapCantrip = !!characterId && editable && rule.cantripSwap && reason === "longRest";

  if (!open) {
    return <p className="rounded-lg border border-border bg-surface-2/40 px-3 py-2 text-xs text-muted">{ruleText}</p>;
  }

  const close = () =>
    update((p) => {
      if (multiclass) return { ...p, prepareDone: [...new Set([...(p.prepareDone ?? []), character.classId])] };
      const next = { ...p };
      delete next.prepare;
      return next;
    });

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2.5">
        <div className="min-w-0 flex-1 text-sm">
          <div className="font-semibold">
            {heading}: you can {swaps === "one" ? "swap one prepared spell" : "prepare spells"}
            {canSwapCantrip ? " and one cantrip" : ""}
          </div>
          <div className="text-xs text-muted">{ruleText}</div>
        </div>
        {canSwapCantrip && <CantripSwap character={character} characterId={characterId!} reason={reason} />}
        <button
          type="button"
          onClick={() => { setPicked(current); setError(undefined); setEditing(true); }}
          className="rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-background hover:bg-accent-strong"
        >
          Prepare spells
        </button>
        <button type="button" onClick={close} className="rounded-lg px-3 py-1.5 text-sm text-muted hover:text-foreground">
          Keep current
        </button>
      </div>
    );
  }

  const count = preparedCount(key, level);
  const options = prepareOptions(character, level);
  const added = newlyPrepared(current, picked);
  const removed = current.filter((id) => !picked.includes(id));
  const problem = checkPreparedChange(character, level, picked, reason);
  const changed = added.length > 0 || removed.length > 0;
  const byLevel = new Map<number, typeof options>();
  for (const sp of options) byLevel.set(sp.level, [...(byLevel.get(sp.level) ?? []), sp]);

  const toggle = (id: string) => {
    setError(undefined);
    setPicked((list) => {
      if (list.includes(id)) return list.filter((x) => x !== id);
      // One swap: picking a new spell replaces the previous new pick.
      if (swaps === "one" && !current.includes(id)) {
        const without = list.filter((x) => current.includes(x));
        return [...without, id];
      }
      return [...list, id];
    });
  };

  const save = () =>
    startTransition(async () => {
      try {
        const res = await enqueue(() => changePreparedSpells(characterId!, picked, character.classId));
        if (!res.ok) return setError(res.error);
        close();
        setEditing(false);
      } catch {
        setError("Couldn't save. Check your connection.");
      }
    });

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-accent/40 bg-surface-2/40 p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="font-display text-sm font-semibold uppercase tracking-wider text-accent">Prepare spells</h4>
        <span className={`text-sm font-semibold ${picked.length === count ? "text-success" : "text-muted"}`}>
          {picked.length} of {count}
        </span>
      </div>
      <p className="text-xs text-muted">
        {ruleText}
        {swaps === "one" && " Untick the spell to drop, then tick its replacement."}
        {" Always-prepared spells don't count and aren't listed."}
      </p>

      {[...byLevel].map(([lvl, spells]) => (
        <div key={lvl}>
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted">Level {lvl}</div>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {spells.map((sp) => {
              const on = picked.includes(sp.id);
              const full = !on && picked.length >= count;
              return (
                <li key={sp.id} className="relative">
                  <label
                    title={sp.summary}
                    className={`flex cursor-pointer items-start gap-2 rounded-lg border py-2 pl-2.5 pr-16 text-sm transition-colors ${
                      on ? "border-accent/60 bg-accent/10" : "border-border hover:border-muted"
                    } ${full ? "opacity-50" : ""}`}
                  >
                    <input type="checkbox" checked={on} disabled={full} onChange={() => toggle(sp.id)} className="mt-0.5 accent-accent" />
                    <span className="min-w-0">
                      <span className="font-medium">{sp.name}</span>
                      {sp.concentration && <span className="ml-1 text-xs text-muted">(C)</span>}
                      {sp.ritual && <span className="ml-1 text-xs text-muted">(R)</span>}
                      {current.includes(sp.id) && !on && <span className="ml-1.5 text-[10px] font-bold text-danger">DROP</span>}
                      {!current.includes(sp.id) && on && <span className="ml-1.5 text-[10px] font-bold text-success">NEW</span>}
                      <span className="block truncate text-xs text-muted">{sp.summary}</span>
                    </span>
                  </label>
                  <SpellInfo id={sp.id} className="absolute right-2 top-1.5 rounded px-1 py-0.5 text-xs font-semibold text-accent hover:underline" />
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      {(error || (changed && problem)) && <p className="text-sm text-danger">{error ?? problem}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending || !changed || !!problem}
          onClick={save}
          className="rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-background hover:bg-accent-strong disabled:opacity-40"
        >
          {pending ? "Saving…" : "Save prepared spells"}
        </button>
        <button type="button" onClick={() => setEditing(false)} className="rounded-lg px-3 py-1.5 text-sm text-muted hover:text-foreground">
          Cancel
        </button>
      </div>
    </div>
  );
}

/** Wizard: after a Long Rest, replace one cantrip with another from the class list. */
function CantripSwap({ character, characterId, reason }: { character: EffectiveInput; characterId: string; reason: PlayState["prepare"] }) {
  const { enqueue } = usePlay();
  const list = castingFor(castingKey(character))?.list;
  const known = character.spells?.cantrips ?? [];
  const [drop, setDrop] = useState("");
  const [take, setTake] = useState("");
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();
  if (!list || done) return null;
  const next = drop && take ? known.map((id) => (id === drop ? take : id)) : known;
  const problem = drop && take ? checkCantripSwap(character, next, reason) : null;
  const save = () =>
    startTransition(async () => {
      try {
        const res = await enqueue(() => swapCantrip(characterId, next, character.classId));
        if (!res.ok) return setError(res.error);
        setDone(true);
      } catch {
        setError("Couldn't save. Check your connection.");
      }
    });
  const select = "rounded-md border border-border bg-surface px-2 py-1 text-sm";
  return (
    <div className="flex w-full flex-wrap items-center gap-2 border-t border-accent/20 pt-2 text-sm">
      <span className="text-xs font-semibold uppercase tracking-wider text-muted">Swap a cantrip</span>
      <select aria-label="Cantrip to replace" value={drop} onChange={(e) => { setDrop(e.target.value); setError(undefined); }} className={select}>
        <option value="">Replace…</option>
        {known.map((id) => <option key={id} value={id}>{getSpell(id)?.name ?? id}</option>)}
      </select>
      <span aria-hidden>→</span>
      <select aria-label="New cantrip" value={take} onChange={(e) => { setTake(e.target.value); setError(undefined); }} className={select}>
        <option value="">with…</option>
        {spellsFor(list, 0).filter((s) => !known.includes(s.id)).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <button
        type="button"
        disabled={!drop || !take || !!problem || pending}
        onClick={save}
        className="rounded-lg bg-accent px-3 py-1 text-sm font-semibold text-background hover:bg-accent-strong disabled:opacity-40"
      >
        {pending ? "Saving…" : "Swap"}
      </button>
      {(error || problem) && <span className="text-xs text-danger">{error ?? problem}</span>}
    </div>
  );
}
