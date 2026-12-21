"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { fillOwedPicks } from "@/app/characters/actions";
import { classViews, subclassOf, type EffectiveInput } from "@/lib/character/advancement";
import { checkFill, familiarInfo, owedChoices, primalCompanion, shapedCreature, wildShapeInfo, FAMILIAR_TYPES, type OwedChoice, type PrimalKind } from "@/lib/character/companions";
import { currentPicks } from "@/lib/character/levelUp";
import { enterWildShape, leaveWildShape, usesLeft } from "@/lib/character/play";
import type { DerivedStats } from "@/lib/character/rules";
import { formatModifier } from "@/lib/character/scores";
import { ABILITIES, CLASS_CHOICES, SKILL_INFO, getCreature, type Ability, type Creature, type Skill } from "@/lib/rules";
import { usePlay } from "../play/PlayContext";

const btn = "rounded-md border border-border bg-surface-2 px-2 py-1 text-xs font-semibold hover:border-muted disabled:opacity-40";
const select = "rounded-md border border-border bg-surface-2 px-2 py-1 text-sm";
const mod = (n: number) => Math.floor((n - 10) / 2);

/** Does this character have anything for the Companions tab? */
export function hasCompanions(character: EffectiveInput, level: number, s: DerivedStats): boolean {
  return !!(wildShapeInfo(character, s.modifiers.wis, level) || familiarInfo(character, level) || primalKind(character) || owedChoices(character, level).length);
}

function primalKind(character: EffectiveInput): { kind: PrimalKind; level: number } | null {
  const ranger = classViews(character).find((v) => v.view.classId === "ranger");
  if (!ranger || subclassOf(ranger.view) !== "beast-master") return null;
  const def = CLASS_CHOICES.ranger?.find((c) => c.id === "primal-companion");
  const kind = def ? currentPicks(ranger.view, def)[0] : undefined;
  return kind ? { kind: kind as PrimalKind, level: ranger.level } : null;
}

/** Wild Shape forms, familiars and a Beast Master's companion, as stat blocks. */
export function Companions({ character, level, s, characterId }: { character: EffectiveInput; level: number; s: DerivedStats; characterId?: string }) {
  const owed = owedChoices(character, level);
  const wild = wildShapeInfo(character, s.modifiers.wis, level);
  const familiar = familiarInfo(character, level);
  const primal = primalKind(character);
  const rangerCasting = s.spellcasting.find((c) => c.classId === "ranger");
  const singleRanger = classViews(character).length === 1;
  return (
    <div className="flex flex-col gap-6 text-sm">
      {owed.map((o) => <OwedPicks key={o.def.id} owed={o} character={character} level={level} characterId={characterId} />)}
      {wild && <WildShape info={wild} s={s} />}
      {primal && rangerCasting && (
        <section className="flex flex-col gap-2">
          <h3 className="font-display text-base font-bold">Primal Companion</h3>
          <StatBlock creature={primalCompanion(primal.kind, singleRanger ? level : primal.level, s.modifiers.wis, s.proficiencyBonus, rangerCasting.attack, rangerCasting.saveDc)} />
          <p className="text-xs text-muted">It acts on your turn and takes the Dodge action unless you command it (Bonus Action, or give up one of your attacks for its Beast&apos;s Strike). After a Long Rest you can summon a different kind.</p>
        </section>
      )}
      {familiar && <Familiar info={familiar} />}
    </div>
  );
}

/** Forms a druid is owed (a character made before forms were tracked): pick them once, any time. */
function OwedPicks({ owed, character, level, characterId }: { owed: OwedChoice; character: EffectiveInput; level: number; characterId?: string }) {
  const router = useRouter();
  const { editable, enqueue } = usePlay();
  const [value, setValue] = useState<string[]>([]);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  if (!editable || !characterId) return null;
  const toggle = (id: string) => setValue((v) => (v.includes(id) ? v.filter((x) => x !== id) : v.length < owed.owed ? [...v, id] : v));
  const save = () => {
    const next = [...owed.have, ...value];
    const problem = checkFill(character, level, owed.def.id, next);
    if (problem) return setError(problem);
    startTransition(async () => {
      try {
        const res = await enqueue(() => fillOwedPicks(characterId, owed.def.id, next));
        if (!res.ok) return setError(res.error);
        setValue([]);
        setError(undefined);
        router.refresh();
      } catch {
        setError("Couldn't save. Check your connection.");
      }
    });
  };
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-accent/40 bg-accent/10 p-3">
      <h3 className="font-semibold">{owed.def.label}: choose {owed.owed} more</h3>
      {owed.def.note && <p className="text-xs text-muted">{owed.def.note}</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        {owed.options.map((o) => {
          const on = value.includes(o.id);
          return (
            <button key={o.id} type="button" aria-pressed={on} disabled={pending || (!on && value.length >= owed.owed)} onClick={() => toggle(o.id)} className={`flex flex-col items-start rounded-lg border p-2 text-left ${on ? "border-accent bg-surface-2" : "border-border hover:border-muted disabled:opacity-40"}`}>
              <span className="font-semibold">{o.name}</span>
              <span className="text-xs text-muted">{o.description}</span>
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-2">
        <button type="button" className={btn} disabled={pending || !value.length} onClick={save}>Save {value.length || ""}</button>
        {error && <span className="text-xs text-danger">{error}</span>}
      </div>
    </section>
  );
}

function WildShape({ info, s }: { info: NonNullable<ReturnType<typeof wildShapeInfo>>; s: DerivedStats }) {
  const { play, editable, update } = usePlay();
  const resource = s.resources.find((r) => r.name === "Wild Shape" || r.name.startsWith("Wild Shape ("));
  const left = resource ? usesLeft(play, resource) : 0;
  const active = getCreature(play.wildShape);
  const [open, setOpen] = useState<string>();
  const shown = active ?? info.forms.find((f) => f.id === open);
  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-base font-bold">Wild Shape</h3>
        <span className="text-xs text-muted">
          {left}/{resource?.uses ?? 0} uses · max CR {info.maxCr}{info.fly ? "" : ", no Fly Speed"} · {info.hours} h · +{info.tempHp} Temp HP{info.moonAc !== null ? ` · AC ${info.moonAc} if higher` : ""}
        </span>
      </div>
      {active ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-accent/50 bg-accent/10 px-3 py-2">
          <span>In the form of a <span className="font-semibold">{active.name}</span>. You keep your HP, Int, Wis, Cha, features and proficiencies, and can&apos;t cast spells{info.druidLevel >= 18 ? " (Beast Spells: you can)" : ""}.</span>
          {editable && <button type="button" className={btn} onClick={() => update(leaveWildShape)}>Leave form</button>}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {info.forms.map((f) => (
            <span key={f.id} className="flex items-center gap-1">
              <button type="button" aria-pressed={open === f.id} onClick={() => setOpen(open === f.id ? undefined : f.id)} className={`rounded-full border px-3 py-1 text-xs ${open === f.id ? "border-accent bg-surface-2" : "border-border hover:border-muted"}`}>
                {f.name} <span className="text-muted">CR {f.crLabel}</span>
              </button>
            </span>
          ))}
          {!info.forms.length && <p className="text-xs text-muted">No known forms yet.</p>}
        </div>
      )}
      {!active && shown && editable && resource?.uses !== undefined && (
        <button type="button" className={`${btn} self-start`} disabled={left < 1} onClick={() => update((p) => enterWildShape(p, shown.id, resource.name, resource.uses!, info.tempHp))}>
          Wild Shape into {shown.name} (Bonus Action, 1 use)
        </button>
      )}
      {shown && <StatBlock creature={shapedCreature(shown, s.scores, info.moonAc)} note={shapeNote(shown, s, info.moonConSave)} />}
    </section>
  );
}

/**
 * Proficiencies kept in Wild Shape, worked out with the form's Str, Dex and Con and your Int, Wis and Cha.
 * Where the form's stat block lists a higher bonus, that one applies.
 */
function shapeNote(form: Creature, s: DerivedStats, moonCon: boolean): string {
  const inForm = (a: Ability) => (MENTAL.has(a) ? s.modifiers[a] : mod(form.scores[a]));
  const skills = (Object.entries(s.skills) as [Skill, DerivedStats["skills"][Skill]][])
    .filter(([, v]) => v.proficient)
    .map(([k, v]) => {
      const a = SKILL_INFO[k].ability;
      return `${SKILL_INFO[k].name} ${formatModifier(v.mod - s.modifiers[a] + inForm(a))}`;
    });
  const saves = ABILITIES.filter((a) => s.savingThrows[a].proficient).map((a) => `${a.toUpperCase()} ${formatModifier(s.proficiencyBonus + inForm(a) + (a === "con" && moonCon ? s.modifiers.wis : 0))}`);
  return [
    "Int, Wis and Cha are yours. You keep your skill and save proficiencies; where the form's bonus is higher, use the form's.",
    skills.length ? `Your skills in this form: ${skills.join(", ")}.` : "",
    saves.length ? `Your proficient saves in this form: ${saves.join(", ")}.` : "",
    moonCon ? "Improved Circle Forms: add your Wis modifier to Constitution saves." : "",
  ]
    .filter(Boolean)
    .join(" ");
}

const MENTAL = new Set<Ability>(["int", "wis", "cha"]);

function Familiar({ info }: { info: NonNullable<ReturnType<typeof familiarInfo>> }) {
  const { play, editable, update } = usePlay();
  const current = getCreature(play.familiar?.form);
  const [form, setForm] = useState(current?.id ?? "");
  const [type, setType] = useState<(typeof FAMILIAR_TYPES)[number]>(info.druidOnly ? "Fey" : play.familiar?.type ?? "Fey");
  const shown = getCreature(form) ?? current;
  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-base font-bold">Familiar</h3>
        <span className="text-xs text-muted">{info.sources.join(" · ")}</span>
      </div>
      {editable && (
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Familiar form" value={form} onChange={(e) => setForm(e.target.value)} className={select}>
            <option value="">Choose a form…</option>
            {info.forms.map((c) => <option key={c.id} value={c.id}>{c.name} (CR {c.crLabel})</option>)}
          </select>
          <select aria-label="Familiar type" value={type} disabled={info.druidOnly} onChange={(e) => setType(e.target.value as typeof type)} className={select}>
            {FAMILIAR_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <button type="button" className={btn} disabled={!form || (current?.id === form && play.familiar?.type === type)} onClick={() => update((p) => ({ ...p, familiar: { form, type, ...(info.druidOnly ? { wildCompanion: true } : {}) } }))}>
            {current ? "Change form" : "Call familiar"}
          </button>
          {current && <button type="button" className={btn} onClick={() => update((p) => { const next = { ...p }; delete next.familiar; return next; })}>Dismiss</button>}
        </div>
      )}
      {shown && <StatBlock creature={{ ...shown, type: current && shown.id === current.id ? play.familiar!.type : type }} note={info.chain ? "Pact of the Chain: give up one of your attacks so the familiar attacks with its Reaction." : "A familiar can't attack (Pact of the Chain aside). Telepathy within 100 ft; it can deliver your touch spells with its Reaction."} />}
      <p className="text-xs text-muted">{info.druidOnly ? "Wild Companion: always Fey; it vanishes when you finish a Long Rest." : "Celestial, Fey or Fiend instead of a Beast. Casting the spell again changes its form."}</p>
    </section>
  );
}

/** A creature's stat block. */
export function StatBlock({ creature: c, note }: { creature: Creature; note?: string }) {
  const entries = (title: string, list?: { name: string; text: string }[]) =>
    list?.length ? (
      <div className="flex flex-col gap-1">
        <h4 className="border-b border-accent/40 text-xs font-semibold uppercase tracking-wider text-accent">{title}</h4>
        {list.map((e) => (
          <p key={e.name}><span className="font-semibold italic">{e.name}.</span> {e.text}</p>
        ))}
      </div>
    ) : null;
  return (
    <article className="flex flex-col gap-2 rounded-xl border border-border bg-surface-2/40 p-3">
      <header>
        <div className="font-display text-lg font-bold">{c.name}</div>
        <div className="text-xs italic text-muted">{c.size} {c.type}{c.crLabel !== "—" ? ` · CR ${c.crLabel}` : ""}</div>
      </header>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        <span><b>AC</b> {c.ac}</span>
        <span><b>HP</b> {c.hp} ({c.hpDice})</span>
        <span><b>Speed</b> {c.speed}</span>
        <span><b>Initiative</b> {formatModifier(c.initiative)}</span>
      </div>
      <div className="grid grid-cols-6 gap-1 text-center text-xs">
        {ABILITIES.map((a) => (
          <div key={a} className="rounded-md border border-border px-1 py-1">
            <div className="font-semibold uppercase text-muted">{a}</div>
            <div>{c.scores[a]} ({formatModifier(c.saves?.[a] ?? mod(c.scores[a]))})</div>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-0.5 text-xs">
        {c.skills && <span><b>Skills</b> {c.skills}</span>}
        {c.resistances && <span><b>Resistances</b> {c.resistances}</span>}
        {c.immunities && <span><b>Immunities</b> {c.immunities}</span>}
        <span><b>Senses</b> {c.senses}</span>
        <span><b>Languages</b> {c.languages}</span>
      </div>
      {entries("Traits", c.traits)}
      {entries("Actions", c.actions)}
      {entries("Bonus Actions", c.bonusActions)}
      {entries("Reactions", c.reactions)}
      {note && <p className="text-xs text-muted">{note}</p>}
    </article>
  );
}
