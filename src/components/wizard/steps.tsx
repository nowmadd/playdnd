"use client";

import { finalScores, grantedSkills } from "@/lib/character/rules";
import type { CharacterInput } from "@/lib/character/schema";
import {
  DEFAULT_SCORES,
  POINT_BUY_BUDGET,
  POINT_BUY_COST,
  POINT_BUY_MAX,
  POINT_BUY_MIN,
  STANDARD_ARRAY,
  abilityModifier,
  formatModifier,
  pointBuySpent,
  roll4d6DropLowest,
} from "@/lib/character/scores";
import {
  ABILITIES,
  ABILITY_NAMES,
  BACKGROUNDS,
  CLASSES,
  FEATS,
  MAGIC_INITIATE_LIST,
  SKILLS,
  SKILL_INFO,
  SPECIES,
  STANDARD_LANGUAGES,
  getBackground,
  getClass,
  getFeat,
  getSpecies,
  type Ability,
  type AbilityScores,
  type ScoreMethod,
  type Skill,
} from "@/lib/rules";
import { ChoiceCard, Section, SkillPicker, StepHeader, inputClass } from "./ui";

export interface StepProps {
  draft: CharacterInput;
  update: (patch: Partial<CharacterInput>) => void;
}

const abbr = (a: Ability) => a.toUpperCase();

// ---------------------------------------------------------------- Class

export function ClassStep({ draft, update }: StepProps) {
  const selected = getClass(draft.classId);
  return (
    <div>
      <StepHeader title="Choose a class" text="Your class is your adventuring profession: how you fight, cast spells and solve problems." />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CLASSES.map((c) => (
          <ChoiceCard
            key={c.id}
            selected={draft.classId === c.id}
            onSelect={() => update({ classId: c.id })}
            title={c.name}
            subtitle={`d${c.hitDie} Hit Die · Primary: ${c.primaryAbilities.map((a) => ABILITY_NAMES[a]).join(" & ")}`}
          />
        ))}
      </div>
      {selected && (
        <Section title={`${selected.name} at level 1`}>
          <dl className="mb-4 grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs uppercase text-muted">Saving throws</dt>
              <dd>{selected.savingThrows.map((a) => ABILITY_NAMES[a]).join(", ")}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-muted">Armor</dt>
              <dd>{selected.armor.join(", ") || "None"}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-muted">Weapons</dt>
              <dd>{selected.weapons.join(", ")}</dd>
            </div>
          </dl>
          <ul className="flex flex-col gap-2 text-sm">
            {selected.features.map((f) => (
              <li key={f.name}>
                <span className="font-semibold">{f.name}.</span> <span className="text-muted">{f.description}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Background

export function BackgroundStep({ draft, update }: StepProps) {
  const bg = getBackground(draft.backgroundId);
  const bonus = draft.backgroundBonus;
  return (
    <div>
      <StepHeader
        title="Choose a background"
        text="Your background is what you did before adventuring. It raises your ability scores and gives you two skills, a tool and an Origin feat."
      />
      <div className="grid gap-3 sm:grid-cols-2">
        {BACKGROUNDS.map((b) => {
          const feat = getFeat(b.originFeat);
          const list = MAGIC_INITIATE_LIST[b.id];
          return (
            <ChoiceCard
              key={b.id}
              selected={draft.backgroundId === b.id}
              onSelect={() => update({ backgroundId: b.id })}
              title={b.name}
              subtitle={`Abilities: ${b.abilities.map(abbr).join(", ")}`}
            >
              Feat: {feat?.name}
              {list ? ` (${list})` : ""} · Skills: {b.skills.map((s) => SKILL_INFO[s].name).join(", ")} · Tool: {b.tool}
            </ChoiceCard>
          );
        })}
      </div>

      {bg && (
        <>
          <Section title="Ability score increases" aside="No score can go above 20">
            <div className="mb-4 flex gap-2">
              <ModeButton active={bonus.mode === "2-1"} onClick={() => update({ backgroundBonus: { mode: "2-1", plus2: bg.abilities[0], plus1: bg.abilities[1] } })}>
                +2 and +1
              </ModeButton>
              <ModeButton active={bonus.mode === "1-1-1"} onClick={() => update({ backgroundBonus: { mode: "1-1-1" } })}>
                +1 to all three
              </ModeButton>
            </div>
            {bonus.mode === "2-1" ? (
              <div className="flex flex-wrap gap-6">
                <AbilitySelect label="+2 to" value={bonus.plus2} options={bg.abilities} onChange={(a) => update({ backgroundBonus: { ...bonus, plus2: a, plus1: a === bonus.plus1 ? bonus.plus2 : bonus.plus1 } })} />
                <AbilitySelect label="+1 to" value={bonus.plus1} options={bg.abilities} onChange={(a) => update({ backgroundBonus: { ...bonus, plus1: a, plus2: a === bonus.plus2 ? bonus.plus1 : bonus.plus2 } })} />
              </div>
            ) : (
              <p className="text-sm">+1 to {bg.abilities.map((a) => ABILITY_NAMES[a]).join(", ")}.</p>
            )}
          </Section>
          <Section title="Origin feat">
            <p className="text-sm">
              <span className="font-semibold">{getFeat(bg.originFeat)?.name}.</span>{" "}
              <span className="text-muted">{getFeat(bg.originFeat)?.description}</span>
            </p>
          </Section>
          <Section title="Starting equipment">
            <p className="text-sm text-muted">{bg.equipment}</p>
          </Section>
        </>
      )}
    </div>
  );
}

function ModeButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-md border px-3 py-1.5 text-sm ${active ? "border-accent bg-accent text-background" : "border-border hover:border-accent"}`}
    >
      {children}
    </button>
  );
}

function AbilitySelect({ label, value, options, onChange }: { label: string; value: Ability; options: readonly Ability[]; onChange: (a: Ability) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      {label}
      <select className={`${inputClass} w-auto`} value={value} onChange={(e) => onChange(e.target.value as Ability)}>
        {options.map((a) => (
          <option key={a} value={a}>
            {ABILITY_NAMES[a]}
          </option>
        ))}
      </select>
    </label>
  );
}

// ---------------------------------------------------------------- Species

export function SpeciesStep({ draft, update }: StepProps) {
  const sp = getSpecies(draft.speciesId);
  const bg = getBackground(draft.backgroundId);
  return (
    <div>
      <StepHeader title="Choose a species" text="Your species gives you traits like darkvision, resistances and special abilities. It doesn't change your ability scores." />
      <div className="grid gap-3 sm:grid-cols-3">
        {SPECIES.map((s) => (
          <ChoiceCard
            key={s.id}
            selected={draft.speciesId === s.id}
            onSelect={() => update({ speciesId: s.id })}
            title={s.name}
            subtitle={`${s.sizes.join(" or ")} · Speed ${s.speed} ft${s.darkvision ? ` · Darkvision ${s.darkvision} ft` : ""}`}
          />
        ))}
      </div>

      {sp && (
        <>
          {sp.option && (
            <Section title={sp.option.label}>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {sp.option.choices.map((c) => (
                  <ChoiceCard key={c.id} selected={draft.speciesOption === c.id} onSelect={() => update({ speciesOption: c.id })} title={c.name}>
                    {c.description}
                  </ChoiceCard>
                ))}
              </div>
            </Section>
          )}
          {sp.sizes.length > 1 && (
            <Section title="Size">
              <div className="flex gap-2">
                {sp.sizes.map((size) => (
                  <ModeButton key={size} active={draft.size === size} onClick={() => update({ size })}>
                    {size}
                  </ModeButton>
                ))}
              </div>
            </Section>
          )}
          {sp.bonusOriginFeat && (
            <Section title="Versatile: choose an Origin feat">
              <div className="grid gap-3 sm:grid-cols-2">
                {FEATS.map((f) => {
                  const duplicate = bg?.originFeat === f.id && !f.repeatable;
                  return (
                    <ChoiceCard
                      key={f.id}
                      selected={draft.bonusFeat === f.id}
                      onSelect={() => !duplicate && update({ bonusFeat: f.id })}
                      title={f.name}
                      subtitle={duplicate ? "Already granted by your background" : f.id === "skilled" ? "Recommended" : undefined}
                    >
                      {f.description}
                    </ChoiceCard>
                  );
                })}
              </div>
            </Section>
          )}
          <Section title="Traits">
            <ul className="flex flex-col gap-2 text-sm">
              {sp.traits.map((t) => (
                <li key={t.name}>
                  <span className="font-semibold">{t.name}.</span> <span className="text-muted">{t.description}</span>
                </li>
              ))}
            </ul>
          </Section>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Abilities

const METHODS: { id: ScoreMethod; name: string; text: string }[] = [
  { id: "standard", name: "Standard Array", text: "Assign 15, 14, 13, 12, 10 and 8." },
  { id: "pointBuy", name: "Point Buy", text: "Spend 27 points on scores from 8 to 15." },
  { id: "roll", name: "Roll", text: "Roll 4d6 six times, drop the lowest die each time." },
];

export const UNASSIGNED: AbilityScores = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };

export function AbilitiesStep({ draft, update, rolls, setRolls }: StepProps & { rolls: number[]; setRolls: (r: number[]) => void }) {
  const cls = getClass(draft.classId);
  const final = finalScores(draft);

  const setMethod = (method: ScoreMethod) => {
    if (method === draft.scoreMethod) return;
    setRolls([]);
    update({ scoreMethod: method, baseScores: method === "pointBuy" ? DEFAULT_SCORES : UNASSIGNED });
  };

  const rollAll = () => {
    const values = ABILITIES.map(() => roll4d6DropLowest().total);
    setRolls(values);
    update({ baseScores: UNASSIGNED });
  };

  return (
    <div>
      <StepHeader
        title="Determine ability scores"
        text={`Put your highest scores in your class's primary abilities${cls ? ` (${cls.primaryAbilities.map((a) => ABILITY_NAMES[a]).join(" & ")})` : ""}. Your background bonuses are added on top.`}
      />
      <div className="grid gap-3 sm:grid-cols-3">
        {METHODS.map((m) => (
          <ChoiceCard key={m.id} selected={draft.scoreMethod === m.id} onSelect={() => setMethod(m.id)} title={m.name}>
            {m.text}
          </ChoiceCard>
        ))}
      </div>

      {draft.scoreMethod === "pointBuy" && (
        <PointBuy scores={draft.baseScores} final={final} primaries={cls?.primaryAbilities ?? []} onChange={(baseScores) => update({ baseScores })} />
      )}

      {draft.scoreMethod === "standard" && (
        <Section title="Assign the Standard Array">
          <PoolAssigner pool={[...STANDARD_ARRAY]} scores={draft.baseScores} final={final} primaries={cls?.primaryAbilities ?? []} onChange={(baseScores) => update({ baseScores })} />
        </Section>
      )}

      {draft.scoreMethod === "roll" && (
        <Section title="Roll and assign" aside={rolls.length ? `Rolled: ${rolls.join(", ")}` : undefined}>
          <button type="button" onClick={rollAll} className="mb-4 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-background hover:bg-accent-strong">
            {rolls.length ? "Roll again" : "Roll 4d6 × 6"}
          </button>
          {rolls.length > 0 && (
            <PoolAssigner pool={rolls} scores={draft.baseScores} final={final} primaries={cls?.primaryAbilities ?? []} onChange={(baseScores) => update({ baseScores })} />
          )}
        </Section>
      )}
    </div>
  );
}

/**
 * Assign each value in `pool` to one ability. Values are tracked by their position
 * in the pool, so rolls with duplicate numbers still assign correctly.
 */
function PoolAssigner({
  pool,
  scores,
  final,
  primaries,
  onChange,
}: {
  pool: number[];
  scores: AbilityScores;
  final: AbilityScores;
  primaries: Ability[];
  onChange: (s: AbilityScores) => void;
}) {
  // Work out which pool slot each ability currently holds.
  const slotOf: Partial<Record<Ability, number>> = {};
  const used = new Set<number>();
  for (const a of ABILITIES) {
    const idx = pool.findIndex((v, i) => v === scores[a] && !used.has(i));
    if (idx >= 0) {
      slotOf[a] = idx;
      used.add(idx);
    }
  }

  const assign = (ability: Ability, slot: number | undefined) => {
    const next = { ...scores };
    const holder = ABILITIES.find((a) => a !== ability && slotOf[a] === slot && slot !== undefined);
    // Swap: whoever held this value takes the ability's old value.
    if (holder) next[holder] = scores[ability];
    next[ability] = slot === undefined ? 0 : pool[slot];
    onChange(next);
  };

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {ABILITIES.map((a) => (
        <label key={a} className="flex items-center gap-3 rounded-lg border border-border bg-surface-2 p-3">
          <span className="w-28 text-sm">
            {ABILITY_NAMES[a]}
            {primaries.includes(a) && <span className="ml-1 text-accent" title="Primary ability">★</span>}
          </span>
          <select
            className={`${inputClass} w-20`}
            value={slotOf[a] ?? ""}
            onChange={(e) => assign(a, e.target.value === "" ? undefined : Number(e.target.value))}
          >
            <option value="">–</option>
            {pool.map((v, i) => (
              <option key={i} value={i}>
                {v}
                {used.has(i) && slotOf[a] !== i ? " (swap)" : ""}
              </option>
            ))}
          </select>
          <FinalScore base={scores[a]} final={final[a]} />
        </label>
      ))}
    </div>
  );
}

function PointBuy({ scores, final, primaries, onChange }: { scores: AbilityScores; final: AbilityScores; primaries: Ability[]; onChange: (s: AbilityScores) => void }) {
  const spent = pointBuySpent(scores);
  const remaining = POINT_BUY_BUDGET - spent;
  const canRaise = (a: Ability) => scores[a] < POINT_BUY_MAX && POINT_BUY_COST[scores[a] + 1] - POINT_BUY_COST[scores[a]] <= remaining;

  return (
    <Section title="Point Buy" aside={`${remaining} of ${POINT_BUY_BUDGET} points left`}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ABILITIES.map((a) => (
          <div key={a} className="flex items-center gap-3 rounded-lg border border-border bg-surface-2 p-3">
            <span className="w-28 text-sm">
              {ABILITY_NAMES[a]}
              {primaries.includes(a) && <span className="ml-1 text-accent" title="Primary ability">★</span>}
            </span>
            <button type="button" aria-label={`Lower ${ABILITY_NAMES[a]}`} disabled={scores[a] <= POINT_BUY_MIN} onClick={() => onChange({ ...scores, [a]: scores[a] - 1 })} className="h-8 w-8 rounded border border-border disabled:opacity-30">
              −
            </button>
            <span className="w-6 text-center font-mono">{scores[a]}</span>
            <button type="button" aria-label={`Raise ${ABILITY_NAMES[a]}`} disabled={!canRaise(a)} onClick={() => onChange({ ...scores, [a]: scores[a] + 1 })} className="h-8 w-8 rounded border border-border disabled:opacity-30">
              +
            </button>
            <FinalScore base={scores[a]} final={final[a]} />
          </div>
        ))}
      </div>
    </Section>
  );
}

function FinalScore({ base, final }: { base: number; final: number }) {
  if (!base) return <span className="ml-auto text-sm text-muted">—</span>;
  const bonus = final - base;
  return (
    <span className="ml-auto text-right text-sm">
      <span className="font-semibold">{final}</span> <span className="text-muted">({formatModifier(abilityModifier(final))})</span>
      {bonus > 0 && <span className="block text-xs text-accent">+{bonus} background</span>}
    </span>
  );
}

// ---------------------------------------------------------------- Skills

export function SkillsStep({ draft, update }: StepProps) {
  const cls = getClass(draft.classId);
  const sp = getSpecies(draft.speciesId);
  const background = grantedSkills(draft.backgroundId);

  // Skills picked in *other* groups, so each picker can disable them.
  const takenExcept = (own: Skill[]) =>
    new Set<Skill>([...background, ...draft.classSkills, ...draft.speciesSkills, ...draft.featSkills].filter((s) => !own.includes(s)));

  const speciesCount = (sp?.skillChoiceFrom ? 1 : 0) + (sp?.bonusSkillChoices ?? 0);
  const speciesOptions = sp?.bonusSkillChoices ? SKILLS : (sp?.skillChoiceFrom ?? []);

  return (
    <div>
      <StepHeader title="Choose skills" text="You're proficient in these skills, adding your Proficiency Bonus (+2) to checks with them." />

      <Section title={`From your background (${getBackground(draft.backgroundId)?.name ?? "none"})`}>
        <p className="text-sm">{background.map((s) => SKILL_INFO[s].name).join(", ") || "Choose a background first."}</p>
      </Section>

      {cls && (
        <Section title={`From your class (${cls.name})`} aside={`${draft.classSkills.length} of ${cls.skillChoices.count}`}>
          <SkillPicker
            options={cls.skillChoices.from === "any" ? SKILLS : cls.skillChoices.from}
            value={draft.classSkills}
            count={cls.skillChoices.count}
            taken={takenExcept(draft.classSkills)}
            onChange={(classSkills) => update({ classSkills })}
          />
        </Section>
      )}

      {sp && speciesCount > 0 && (
        <Section title={`From your species (${sp.bonusSkillChoices ? "Skillful" : "Keen Senses"})`} aside={`${draft.speciesSkills.length} of ${speciesCount}`}>
          <SkillPicker options={speciesOptions} value={draft.speciesSkills} count={speciesCount} taken={takenExcept(draft.speciesSkills)} onChange={(speciesSkills) => update({ speciesSkills })} />
        </Section>
      )}

      {draft.bonusFeat === "skilled" && (
        <Section title="From the Skilled feat" aside={`${draft.featSkills.length} of 3`}>
          <SkillPicker options={SKILLS} value={draft.featSkills} count={3} taken={takenExcept(draft.featSkills)} onChange={(featSkills) => update({ featSkills })} />
          <p className="mt-2 text-xs text-muted">Skilled can also give tool proficiencies. Tool choices are coming with equipment.</p>
        </Section>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Details

const ALIGNMENTS = [
  "Lawful Good",
  "Neutral Good",
  "Chaotic Good",
  "Lawful Neutral",
  "Neutral",
  "Chaotic Neutral",
  "Lawful Evil",
  "Neutral Evil",
  "Chaotic Evil",
];

export function DetailsStep({ draft, update }: StepProps) {
  const toggleLanguage = (lang: string) =>
    update({
      languages: draft.languages.includes(lang) ? draft.languages.filter((l) => l !== lang) : [...draft.languages, lang].slice(-2),
    });

  return (
    <div>
      <StepHeader title="Final details" text="Name your hero, choose your languages and tell their story." />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          Name
          <input className={inputClass} value={draft.name} maxLength={60} onChange={(e) => update({ name: e.target.value })} placeholder="e.g. Thessaly Brightwater" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Alignment (optional)
          <select className={inputClass} value={draft.alignment ?? ""} onChange={(e) => update({ alignment: e.target.value || undefined })}>
            <option value="">—</option>
            {ALIGNMENTS.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
      </div>

      <Section title="Languages" aside={`Common + ${draft.languages.length} of 2`}>
        <div className="flex flex-wrap gap-2">
          {STANDARD_LANGUAGES.map((lang) => {
            const selected = draft.languages.includes(lang);
            return (
              <button
                key={lang}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleLanguage(lang)}
                className={`rounded-full border px-3 py-1 text-sm ${selected ? "border-accent bg-accent text-background" : "border-border hover:border-accent"}`}
              >
                {lang}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Backstory (optional)">
        <textarea className={`${inputClass} min-h-32`} maxLength={4000} value={draft.backstory ?? ""} onChange={(e) => update({ backstory: e.target.value || undefined })} />
      </Section>
    </div>
  );
}
