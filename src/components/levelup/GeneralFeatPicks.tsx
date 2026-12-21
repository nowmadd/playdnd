"use client";

import type { EffectiveInput, LevelFeatPick } from "@/lib/character/advancement";
import { featMasteryOptions } from "@/lib/character/levelUp";
import { proficiencyBonusFor, proficientSkills } from "@/lib/character/rules";
import { SPELLS, SKILLS, SKILL_INFO, type FeatPickSpec, type Skill } from "@/lib/rules";
import { FilteredPicker } from "./FilteredPicker";

const select = "rounded-md border border-border bg-surface-2 px-2 py-1.5 text-sm";
const chip = (on: boolean) =>
  `rounded-full border px-3 py-1 text-sm transition-colors disabled:opacity-40 ${on ? "border-accent bg-accent/15 text-foreground" : "border-border text-muted hover:text-foreground"}`;

/**
 * The choices General feats and Epic Boons ask for (see FeatPickSpec): a skill or Expertise, damage
 * types, spells, a weapon. `characterLevel` is the level being gained (Ritual Caster's spell count).
 */
export function GeneralFeatPicks({
  eff,
  spec,
  characterLevel,
  takenTypes = [],
  value,
  onChange,
}: {
  eff: EffectiveInput;
  spec: FeatPickSpec;
  characterLevel: number;
  /** Damage types this feat already has from an earlier copy (Elemental Adept). */
  takenTypes?: string[];
  value: LevelFeatPick;
  onChange: (v: LevelFeatPick) => void;
}) {
  const prof = proficientSkills(eff);
  const expert = new Set(eff.expertise ?? []);
  const set = (patch: Partial<LevelFeatPick>) => onChange({ ...value, ...patch });
  const skills = value.skills ?? [];
  const expertise = value.expertise ?? [];
  const types = value.damageTypes ?? [];
  const spells = value.spells ?? [];
  const label = (s: Skill) => SKILL_INFO[s].name;

  return (
    <div className="mt-3 flex flex-col gap-3 text-sm">
      {spec.skillOrExpertise && (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-muted">Choose one: proficiency, or Expertise if you&apos;re already proficient.</span>
          <div className="flex flex-wrap gap-1.5">
            {spec.skillOrExpertise.map((s) => {
              const on = skills.includes(s) || expertise.includes(s);
              const already = expert.has(s);
              return (
                <button key={s} type="button" aria-pressed={on} disabled={already} className={chip(on)} onClick={() => set(prof.has(s) ? { skills: [], expertise: [s] } : { skills: [s], expertise: [] })}>
                  {label(s)} {already ? "(Expertise already)" : prof.has(s) ? "→ Expertise" : "→ proficiency"}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {spec.skillAndExpertise && (
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="New skill proficiency" value={skills[0] ?? ""} onChange={(e) => set({ skills: e.target.value ? [e.target.value as Skill] : [] })} className={select}>
            <option value="">New skill proficiency…</option>
            {SKILLS.filter((s) => !prof.has(s)).map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
          <ExpertiseSelect skills={SKILLS.filter((s) => (prof.has(s) || skills.includes(s)) && !expert.has(s))} value={expertise[0]} onChange={(e) => set({ expertise: e ? [e] : [] })} />
        </div>
      )}

      {spec.expertise && <ExpertiseSelect skills={SKILLS.filter((s) => !expert.has(s))} value={expertise[0]} onChange={(e) => set({ expertise: e ? [e] : [] })} />}

      {spec.damageTypes && (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-muted">Choose {spec.damageTypes.count === 1 ? "a damage type" : `${spec.damageTypes.count} damage types`} ({types.length}/{spec.damageTypes.count}).</span>
          <div className="flex flex-wrap gap-1.5">
            {spec.damageTypes.from.filter((t) => !takenTypes.includes(t)).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={types.includes(t)}
                className={chip(types.includes(t))}
                onClick={() => set({ damageTypes: types.includes(t) ? types.filter((x) => x !== t) : spec.damageTypes!.count === 1 ? [t] : types.length < spec.damageTypes!.count ? [...types, t] : types })}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      )}

      {spec.spells && (() => {
        const { level, schools, ritual } = spec.spells;
        const count = spec.spells.count === "pb" ? proficiencyBonusFor(characterLevel) : spec.spells.count;
        const offered = SPELLS.filter((s) => s.level === level && (!schools || schools.includes(s.school)) && (!ritual || s.ritual));
        return (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-muted">
              Choose {count} level {level} {schools ? `${schools.join(" or ")} ` : ""}{ritual ? "Ritual " : ""}spell{count > 1 ? "s" : ""} from any class list ({spells.length}/{count}).
            </span>
            <FilteredPicker spells={offered} value={spells} count={count} onChange={(ids) => set({ spells: ids })} />
          </div>
        );
      })()}

      {spec.weaponMastery && (
        <select aria-label="Weapon Master weapon" value={value.weapon ?? ""} onChange={(e) => set({ weapon: e.target.value || undefined })} className={`${select} w-full sm:w-auto`}>
          <option value="">Weapon whose mastery you use…</option>
          {featMasteryOptions(eff).map((w) => <option key={w.id} value={w.id}>{w.name} ({w.mastery})</option>)}
        </select>
      )}
    </div>
  );
}

function ExpertiseSelect({ skills, value, onChange }: { skills: Skill[]; value?: Skill; onChange: (s?: Skill) => void }) {
  return (
    <select aria-label="Expertise" value={value ?? ""} onChange={(e) => onChange((e.target.value || undefined) as Skill | undefined)} className={select}>
      <option value="">Expertise in…</option>
      {skills.map((s) => <option key={s} value={s}>{SKILL_INFO[s].name}</option>)}
    </select>
  );
}
