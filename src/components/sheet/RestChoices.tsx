"use client";

import { useState, useTransition } from "react";
import { changeRestChoices } from "@/app/characters/actions";
import type { EffectiveInput } from "@/lib/character/advancement";
import { classViews, spellMasteryOf } from "@/lib/character/advancement";
import { currentPicks } from "@/lib/character/levelUp";
import { checkRestChange, currentSpeciesCantrip, doneKeys, restOptions, type RestChange } from "@/lib/character/restChoices";
import { CLASS_CHOICES, getSpell } from "@/lib/rules";
import type { ClassChoice } from "@/lib/rules";
import { usePlay } from "../play/PlayContext";

const select = "rounded-md border border-border bg-surface-2 px-2 py-1 text-sm";

/**
 * Right after a rest: change what the class lets you change then (Weapon Mastery weapons, Aspect of the
 * Wilds, a Circle of the Land's land). Hidden when there's nothing to change. The server checks again.
 */
export function RestChoices({ character, level, characterId }: { character: EffectiveInput; level: number; characterId?: string }) {
  const { play, editable, enqueue, update } = usePlay();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const opts = restOptions(character, play.rest, play.restChanged, level);
  if (!characterId || !editable || (!opts.masteries && !opts.choices.length && !opts.spellMastery && !opts.speciesCantrip)) return null;
  const viewOf = (def: ClassChoice) => classViews(character).find((v) => (CLASS_CHOICES[v.view.classId] ?? []).includes(def))?.view ?? character;
  const wizard = classViews(character).find((v) => v.view.classId === "wizard")?.view;
  const mastery = wizard ? spellMasteryOf(wizard) : [];

  const save = (change: RestChange) => {
    const problem = checkRestChange(character, level, play.rest, play.restChanged ?? [], change);
    if (problem) return setError(problem);
    setError(undefined);
    startTransition(async () => {
      try {
        const res = await enqueue(() => changeRestChoices(characterId, change));
        if (!res.ok) return setError(res.error);
        const once = doneKeys(character, change);
        if (once.length) update((p) => ({ ...p, restChanged: [...(p.restChanged ?? []), ...once] }));
      } catch {
        setError("Couldn't save. Check your connection.");
      }
    });
  };

  const masteries = character.weaponMasteries ?? [];
  return (
    <div className="relative mt-2 flex flex-col gap-2 rounded-xl border border-accent/40 bg-accent/10 px-3 py-2.5 text-sm">
      <div className="font-semibold">You finished a {play.rest === "long" ? "Long" : "Short"} Rest: you can change these</div>
      {opts.masteries && (
        <Row label={`Weapon Mastery${opts.masteries.rule === "one" ? " (one weapon)" : ""}`}>
          {masteries.map((id, i) => (
            <select
              key={`${i}-${id}`}
              aria-label={`Weapon Mastery ${i + 1}`}
              value={id}
              disabled={pending}
              onChange={(e) => save({ weaponMasteries: masteries.map((m, j) => (j === i ? e.target.value : m)) })}
              className={select}
            >
              {opts.masteries!.options
                .filter((w) => w.id === id || !masteries.includes(w.id))
                .map((w) => <option key={w.id} value={w.id}>{w.name} ({w.mastery})</option>)}
            </select>
          ))}
        </Row>
      )}
      {opts.choices.map((def) => (
        <ChoiceRow key={def.id} def={def} have={currentPicks(viewOf(def), def)} options={opts.choiceOptions[def.id] ?? []} pending={pending} onChange={(picks) => save({ picks: { [def.id]: picks } })} />
      ))}
      {opts.spellMastery && (
        <Row label="Spell Mastery (one spell)">
          {([1, 2] as const).map((lvl, i) => (
            <select key={lvl} aria-label={`Spell Mastery level ${lvl}`} value={mastery[i]} disabled={pending} onChange={(e) => save({ spellMastery: mastery.map((m, j) => (j === i ? e.target.value : m)) })} className={select}>
              {opts.spellMastery![lvl].map((s) => <option key={s.id} value={s.id}>{s.name} (level {lvl})</option>)}
            </select>
          ))}
        </Row>
      )}
      {opts.speciesCantrip && (
        <Row label="High Elf cantrip">
          <select aria-label="High Elf cantrip" value={currentSpeciesCantrip(character)} disabled={pending} onChange={(e) => save({ speciesCantrip: e.target.value })} className={select}>
            {!opts.speciesCantrip.some((s) => s.id === currentSpeciesCantrip(character)) && <option value={currentSpeciesCantrip(character)}>{getSpell(currentSpeciesCantrip(character))?.name}</option>}
            {opts.speciesCantrip.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Row>
      )}
      {error && <p className="text-xs text-danger">{error}</p>}
      <p className="text-xs text-muted">This closes once you&apos;re back in action (taking damage or spending a resource).</p>
    </div>
  );
}

function ChoiceRow({ def, have, options, pending, onChange }: { def: ClassChoice; have: string[]; options: { id: string; name: string }[]; pending: boolean; onChange: (picks: string[]) => void }) {
  return (
    <Row label={`${def.label}${def.restChangeOne ? " (one)" : ""}`}>
      {have.map((id, i) => (
        <select key={`${i}-${id}`} aria-label={`${def.label} ${i + 1}`} value={id} disabled={pending} onChange={(e) => onChange(have.map((x, j) => (j === i ? e.target.value : x)))} className={select}>
          {options.filter((o) => o.id === id || !have.includes(o.id)).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      ))}
    </Row>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-40 text-xs font-semibold uppercase tracking-wider text-muted">{label}</span>
      {children}
    </div>
  );
}
