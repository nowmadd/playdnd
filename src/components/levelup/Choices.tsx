"use client";

import type { EffectiveInput, LevelUp } from "@/lib/character/advancement";
import { cantripsNow, choicesAt, currentPicks, heldPicks, lessonBlocked, neededPicks, optionsFor, replaceableChoices, type LevelUpPlan } from "@/lib/character/levelUp";
import { alwaysPrepared, castingFor, classSpellPool } from "@/lib/character/prepare";
import { allTools, knownLanguages, proficientSkills } from "@/lib/character/rules";
import { SKILLS, SKILL_INFO, WEAPONS, getSpell, spellsFor, type ClassChoice, type Spell } from "@/lib/rules";
import { FilteredPicker } from "./FilteredPicker";

const select = "rounded-md border border-border bg-surface-2 px-2 py-1.5 text-sm";

/** The class's level choices (skills, Expertise, weapon masteries, options) and the swaps a level allows. */
export function LevelChoices({
  eff,
  plan,
  subclassId,
  choice,
  set,
  Section,
}: {
  eff: EffectiveInput;
  plan: LevelUpPlan;
  subclassId: string | undefined;
  choice: LevelUp;
  set: (patch: Partial<LevelUp>) => void;
  Section: (p: { title: string; note?: string; count?: [number, number]; children: React.ReactNode }) => React.ReactNode;
}) {
  const due = choicesAt(eff.classId, plan.level, subclassId, heldPicks(eff, choice.picks));
  const setPicks = (id: string, ids: string[]) => set({ picks: { ...choice.picks, [id]: ids } });
  const setSwap = (key: string, pair?: [string, string]) => {
    const swaps = { ...choice.swaps };
    if (pair) swaps[key] = pair;
    else delete swaps[key];
    set({ swaps });
  };
  const replaceable = replaceableChoices(eff, subclassId, plan.level);
  const list = castingFor(plan.castingKey)?.list;

  return (
    <>
      {due.map(({ def, count }) => (
        <Section key={def.id} title={def.label} note={def.note} count={[choice.picks?.[def.id]?.length ?? 0, count]}>
          <ChoicePicker eff={eff} def={def} count={count} level={plan.level} subclassId={subclassId} cantrips={cantripsNow(eff, choice, plan.level, subclassId)} value={choice.picks?.[def.id] ?? []} onChange={(ids) => setPicks(def.id, ids)} />
        </Section>
      ))}

      {(replaceable.length > 0 || plan.spellSwap || plan.cantripSwap) && (
        <Section title="Optional swaps" note="Gaining a level lets you replace one of these. Leave them empty to keep what you have.">
          <div className="flex flex-col gap-3">
            {replaceable.map((def) => {
              const have = currentPicks(eff, def);
              const needed = neededPicks(def, [...have, ...(choice.picks?.[def.id] ?? [])]);
              const [from, to] = choice.swaps?.[def.id] ?? ["", ""];
              const without = have.filter((x, i) => i !== have.indexOf(from));
              return (
                <SwapRow
                  key={def.id}
                  label={def.label}
                  from={from}
                  to={to}
                  olds={have.filter((id) => !needed.has(id)).map((id) => ({ id, name: def.options?.find((o) => o.id === id)?.name ?? getSpell(id)?.name ?? id }))}
                  news={from ? optionsFor(def, plan.level, without, eff.classId, cantripsNow(eff, choice, plan.level, subclassId), subclassId).filter((o) => o.id !== from && !lessonBlocked(eff, o.id)) : []}
                  onChange={(f, t) => setSwap(def.id, f && t ? [f, t] : f ? [f, ""] : undefined)}
                />
              );
            })}
            {plan.spellSwap && list && (
              <SwapRow
                label="Prepared spell"
                from={choice.swaps?.spell?.[0] ?? ""}
                to={choice.swaps?.spell?.[1] ?? ""}
                olds={(eff.spells?.prepared ?? []).map((id) => ({ id, name: getSpell(id)?.name ?? id }))}
                news={classSpellPool(plan.castingKey, plan.level, plan.maxSpellLevel).filter((s) => !(eff.spells?.prepared ?? []).includes(s.id) && !(choice.prepared ?? []).includes(s.id))}
                onChange={(f, t) => setSwap("spell", f && t ? [f, t] : f ? [f, ""] : undefined)}
              />
            )}
            {plan.cantripSwap && list && (
              <SwapRow
                label="Cantrip"
                from={choice.swaps?.cantrip?.[0] ?? ""}
                to={choice.swaps?.cantrip?.[1] ?? ""}
                olds={(eff.spells?.cantrips ?? []).map((id) => ({ id, name: getSpell(id)?.name ?? id }))}
                news={spellsFor(list, 0).filter((s) => !(eff.spells?.cantrips ?? []).includes(s.id) && !(choice.cantrips ?? []).includes(s.id))}
                onChange={(f, t) => setSwap("cantrip", f && t ? [f, t] : f ? [f, ""] : undefined)}
              />
            )}
          </div>
        </Section>
      )}
    </>
  );
}

function ChoicePicker({ eff, def, count, level, subclassId, cantrips, value, onChange }: { eff: EffectiveInput; def: ClassChoice; count: number; level: number; subclassId: string | undefined; cantrips: string[]; value: string[]; onChange: (ids: string[]) => void }) {
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : count === 1 ? [id] : value.length < count ? [...value, id] : value);

  if (def.kind === "skill" || def.kind === "expertise") {
    const prof = proficientSkills(eff);
    const expert = new Set(eff.expertise ?? []);
    const skills = (def.skills ?? [...SKILLS]).filter((s) => (def.kind === "skill" ? !prof.has(s) : prof.has(s) && !expert.has(s)));
    return (
      <div className="flex flex-wrap gap-2">
        {skills.map((s) => <Chip key={s} on={value.includes(s)} onClick={() => toggle(s)}>{SKILL_INFO[s].name}</Chip>)}
        {!skills.length && <p className="text-sm text-muted">No eligible skills.</p>}
      </div>
    );
  }

  if (def.kind === "tool") {
    const have = new Set(allTools(eff));
    const tools = (def.tools ?? []).filter((t) => !have.has(t));
    return (
      <div className="flex flex-wrap gap-2">
        {tools.map((t) => <Chip key={t} on={value.includes(t)} onClick={() => toggle(t)}>{t}</Chip>)}
      </div>
    );
  }

  if (def.kind === "language") {
    const known = new Set(knownLanguages(eff));
    const languages = (def.languages ?? []).filter((l) => !known.has(l));
    return (
      <div className="flex flex-wrap gap-2">
        {languages.map((l) => <Chip key={l} on={value.includes(l)} onClick={() => toggle(l)}>{l}</Chip>)}
      </div>
    );
  }

  if (def.kind === "weaponMastery") {
    const have = new Set(eff.weaponMasteries ?? []);
    const weapons = WEAPONS.filter((w) => !have.has(w.id) && (!def.meleeOnly || w.kind === "Melee"));
    return (
      <div className="flex flex-wrap items-center gap-2">
        {Array.from({ length: count }, (_, i) => (
          <select key={i} aria-label={`${def.label} ${i + 1}`} value={value[i] ?? ""} onChange={(e) => { const next = [...value]; next[i] = e.target.value; onChange(next.filter(Boolean)); }} className={select}>
            <option value="">Choose a weapon…</option>
            {weapons.filter((w) => w.id === value[i] || !value.includes(w.id)).map((w) => <option key={w.id} value={w.id}>{w.name} ({w.mastery})</option>)}
          </select>
        ))}
      </div>
    );
  }

  const have = currentPicks(eff, def);
  if (def.kind === "spell") {
    // Spells you already have prepared or always prepared would be wasted picks.
    const owned = new Set([...(eff.spells?.prepared ?? []), ...(eff.spells?.cantrips ?? []), ...alwaysPrepared(eff, level)]);
    const spells = optionsFor(def, level, have, eff.classId).flatMap((o) => getSpell(o.id) ?? []).filter((sp: Spell) => value.includes(sp.id) || !owned.has(sp.id));
    return <FilteredPicker spells={spells} value={value} count={count} onChange={onChange} />;
  }
  const options = optionsFor(def, level, [...have, ...value.filter((id) => !(def.options?.find((o) => o.id === id)?.repeatable))], eff.classId, cantrips, subclassId).filter((o) => !lessonBlocked(eff, o.id));
  const shown = [...(def.options ?? []).filter((o) => value.includes(o.id)), ...options.filter((o) => !value.includes(o.id))];
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {shown.map((o) => {
        const on = value.includes(o.id);
        const blocked = !on && value.length >= count && count !== 1;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            disabled={blocked}
            onClick={() => toggle(o.id)}
            className={`flex flex-col items-start rounded-lg border p-3 text-left text-sm transition-colors ${on ? "border-accent bg-surface-2" : blocked ? "border-border opacity-40" : "border-border hover:border-muted"}`}
          >
            <span className="font-semibold">{o.name}</span>
            <span className="text-xs text-muted">{o.description}</span>
          </button>
        );
      })}
      {have.length > 0 && (
        <p className="text-xs text-muted sm:col-span-2">
          Already chosen: {have.map((id) => def.options?.find((o) => o.id === id)?.name ?? id).join(", ")}
        </p>
      )}
    </div>
  );
}

function SwapRow({
  label,
  from,
  to,
  olds,
  news,
  onChange,
}: {
  label: string;
  from: string;
  to: string;
  olds: { id: string; name: string }[];
  news: { id: string; name: string }[];
  onChange: (from: string, to: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="w-32 text-xs font-semibold uppercase tracking-wider text-muted">{label}</span>
      <select aria-label={`${label} to replace`} value={from} onChange={(e) => onChange(e.target.value, "")} className={select}>
        <option value="">Keep all</option>
        {olds.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
      {from && (
        <>
          <span aria-hidden>→</span>
          <select aria-label={`New ${label}`} value={to} onChange={(e) => onChange(from, e.target.value)} className={select}>
            <option value="">Choose…</option>
            {news.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </>
      )}
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`rounded-full border px-3 py-1 text-sm transition-colors ${on ? "border-accent bg-accent/15" : "border-border text-muted hover:text-foreground"}`}>
      {children}
    </button>
  );
}
