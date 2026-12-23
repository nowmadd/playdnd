"use client";

import { SpellInfo } from "../SpellInfo";
import { GearPicker } from "../sheet/Gear";
import { useState } from "react";
import {
  cantripCount,
  deriveStats,
  featIds,
  goldSpent,
  purchasePrice,
  startingGold,
  featSkillCount,
  finalScores,
  grantedSkills,
  languageCount,
  magicInitiateSources,
  toolSlots,
  weaponMasteryOptions,
} from "@/lib/character/rules";
import type { CharacterInput } from "@/lib/character/schema";
import {
  DEFAULT_SCORES,
  MANUAL_MAX,
  MANUAL_MIN,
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
  CLASS_CHOICE_INFO,
  CLASS_EQUIPMENT,
  BACKGROUND_GOLD,
  formatCoins,
  describeKit,
  MAGIC_INITIATE_LISTS,
  SKILLS,
  SKILL_INFO,
  SPECIES,
  STANDARD_LANGUAGES,
  getBackground,
  getClass,
  getFeat,
  getGear,
  packText,
  getSpecies,
  getSpell,
  spellsFor,
  MASTERY_PROPERTIES,
  RARE_LANGUAGES,
  SPELLS,
  TOOLS,
  type Weapon,
  type Ability,
  type AbilityScores,
  type ScoreMethod,
  type Skill,
  type Spell,
} from "@/lib/rules";
import { CastingAbilityPicker, ChipPicker, ChoiceCard, Section, SkillPicker, StepHeader, inputBase, inputClass } from "./ui";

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
      {selected?.level1Choices?.map((kind) => {
        const info = CLASS_CHOICE_INFO[kind];
        return (
          <Section key={kind} title={`Choose a ${info.label}`}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {info.options.map((o) => (
                <ChoiceCard
                  key={o.id}
                  selected={draft.classChoices?.[kind] === o.id}
                  onSelect={() => update({ classChoices: { ...draft.classChoices, [kind]: o.id } })}
                  title={o.name}
                >
                  {o.description}
                </ChoiceCard>
              ))}
            </div>
          </Section>
        );
      })}
      {selected?.weaponMastery && (
        <Section title="Weapon Mastery" aside={`${(draft.weaponMasteries ?? []).length} of ${selected.weaponMastery.count}`}>
          <p className="mb-3 text-sm text-muted">
            Choose {selected.weaponMastery.count} kinds of {selected.weaponMastery.meleeOnly ? "melee " : ""}weapons. You can use their mastery properties when you attack with them.
          </p>
          <WeaponMasteryPicker
            weapons={weaponMasteryOptions(draft)}
            value={draft.weaponMasteries ?? []}
            count={selected.weaponMastery.count}
            onChange={(weaponMasteries) => update({ weaponMasteries })}
          />
        </Section>
      )}
    </div>
  );
}

function WeaponMasteryPicker({ weapons, value, count, onChange }: { weapons: Weapon[]; value: string[]; count: number; onChange: (ids: string[]) => void }) {
  const full = value.length >= count;
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {weapons.map((w) => {
        const selected = value.includes(w.id);
        const blocked = !selected && full;
        return (
          <button
            key={w.id}
            type="button"
            disabled={blocked}
            aria-pressed={selected}
            onClick={() => onChange(selected ? value.filter((id) => id !== w.id) : [...value, w.id])}
            title={MASTERY_PROPERTIES[w.mastery]}
            className={`flex flex-col items-start rounded-lg border p-3 text-left text-sm ${
              selected ? "border-accent bg-surface-2" : blocked ? "cursor-not-allowed border-border opacity-40" : "border-border hover:border-muted"
            }`}
          >
            <span className="flex w-full justify-between gap-2">
              <span className="font-semibold">{w.name}</span>
              <span className="text-xs text-accent">{w.mastery}</span>
            </span>
            <span className="text-xs text-muted">
              {w.category} {w.kind} · {w.damage}
              {w.properties.length ? ` · ${w.properties.join(", ")}` : ""}
            </span>
          </button>
        );
      })}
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
          const list = b.magicInitiateList;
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
            <p className="text-sm text-muted">
              {describeKit(bg.equipment)}; or {BACKGROUND_GOLD} GP. You choose on the Equipment step.
            </p>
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
      <select className={`${inputBase} w-auto`} value={value} onChange={(e) => onChange(e.target.value as Ability)}>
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
          {sp.spellAbilityChoice && (
            <Section title={`Spellcasting ability for ${sp.option?.label ?? sp.name} spells`}>
              <CastingAbilityPicker value={draft.speciesSpellAbility} onChange={(speciesSpellAbility) => update({ speciesSpellAbility })} />
            </Section>
          )}
          {draft.bonusFeat === "magic-initiate" && (
            <Section title="Magic Initiate spell list">
              <div className="flex flex-wrap gap-2">
                {MAGIC_INITIATE_LISTS.map((list) => {
                  const taken = bg?.magicInitiateList === list;
                  return (
                    <button
                      key={list}
                      type="button"
                      disabled={taken}
                      aria-pressed={draft.bonusFeatList === list}
                      onClick={() => update({ bonusFeatList: list })}
                      title={taken ? "Your background already uses this list" : undefined}
                      className={`rounded-md border px-3 py-1.5 text-sm ${draft.bonusFeatList === list ? "border-accent bg-accent text-background" : "border-border hover:border-accent"} disabled:cursor-not-allowed disabled:opacity-40`}
                    >
                      {list}
                    </button>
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
  { id: "manual", name: "Manual", text: "Type in the scores of a character from an existing campaign." },
];

const MANUAL_START: AbilityScores = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };

export const UNASSIGNED: AbilityScores = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };

export function AbilitiesStep({ draft, update, rolls, setRolls }: StepProps & { rolls: number[]; setRolls: (r: number[]) => void }) {
  const cls = getClass(draft.classId);
  const final = finalScores(draft);

  const setMethod = (method: ScoreMethod) => {
    if (method === draft.scoreMethod) return;
    setRolls([]);
    update({ scoreMethod: method, baseScores: method === "pointBuy" ? DEFAULT_SCORES : method === "manual" ? MANUAL_START : UNASSIGNED });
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
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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

      {draft.scoreMethod === "manual" && (
        <ManualScores scores={draft.baseScores} final={final} primaries={cls?.primaryAbilities ?? []} onChange={(baseScores) => update({ baseScores })} />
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
            className={`${inputBase} w-20`}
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

/**
 * Manual entry for a character joining from an existing campaign: the level 1 scores before background
 * bonuses (those are chosen on the Background step and added on top; later increases come from leveling up).
 */
function ManualScores({ scores, final, primaries, onChange }: { scores: AbilityScores; final: AbilityScores; primaries: Ability[]; onChange: (s: AbilityScores) => void }) {
  return (
    <Section title="Enter your scores" aside={`${MANUAL_MIN} to ${MANUAL_MAX}, before background bonuses`}>
      <p className="mb-3 text-sm text-muted">
        Use the scores your character started with at level 1, without the background&apos;s +2/+1 (added here) and without later increases (those come when you add levels).
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ABILITIES.map((a) => (
          <label key={a} className="flex items-center gap-3 rounded-lg border border-border bg-surface-2 p-3">
            <span className="w-28 text-sm">
              {ABILITY_NAMES[a]}
              {primaries.includes(a) && <span className="ml-1 text-accent" title="Primary ability">★</span>}
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={MANUAL_MIN}
              max={MANUAL_MAX}
              aria-label={`${ABILITY_NAMES[a]} score`}
              className={`${inputBase} w-20`}
              value={scores[a] || ""}
              onChange={(e) => {
                const n = Math.floor(Number(e.target.value));
                onChange({ ...scores, [a]: Number.isFinite(n) ? Math.max(0, Math.min(MANUAL_MAX, n)) : 0 });
              }}
            />
            <FinalScore base={scores[a]} final={final[a]} />
          </label>
        ))}
      </div>
    </Section>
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
  const skilledCount = featSkillCount(draft);
  const featTools = draft.featTools ?? [];
  const proficient = SKILLS.filter((s) => [...background, ...draft.classSkills, ...draft.speciesSkills, ...draft.featSkills].includes(s));
  const speciesOptions = sp?.bonusSkillChoices ? SKILLS : (sp?.skillChoiceFrom ?? []);

  return (
    <div>
      <StepHeader title="Choose skills and tools" text="You add your Proficiency Bonus (+2) to checks with skills and tools you're proficient in." />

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

      {skilledCount > 0 && (
        <Section title="From the Skilled feat (skills or tools)" aside={`${draft.featSkills.length + featTools.length} of ${skilledCount}`}>
          <SkillPicker
            options={SKILLS}
            value={draft.featSkills}
            count={skilledCount - featTools.length}
            taken={takenExcept(draft.featSkills)}
            onChange={(featSkills) => update({ featSkills })}
          />
          <p className="mb-2 mt-4 text-xs uppercase tracking-wider text-muted">Or tools</p>
          <ChipPicker options={TOOLS} value={featTools} count={skilledCount - draft.featSkills.length} onChange={(featTools) => update({ featTools })} />
        </Section>
      )}

      {toolSlots(draft).map((slot) => (
        <Section key={slot.key} title={`Tool: ${slot.label}`} aside={`${(draft.toolChoices?.[slot.key] ?? []).length} of ${slot.count}`}>
          <ChipPicker
            options={slot.options}
            value={draft.toolChoices?.[slot.key] ?? []}
            count={slot.count}
            onChange={(picked) => update({ toolChoices: { ...draft.toolChoices, [slot.key]: picked } })}
          />
        </Section>
      ))}

      {cls?.expertise && (
        <Section title="Expertise" aside={`${(draft.expertise ?? []).length} of ${cls.expertise}`}>
          <p className="mb-3 text-sm text-muted">Double your Proficiency Bonus for two skills you&apos;re proficient in.</p>
          {proficient.length ? (
            <SkillPicker options={proficient} value={draft.expertise ?? []} count={cls.expertise} taken={new Set()} onChange={(expertise) => update({ expertise })} />
          ) : (
            <p className="text-sm text-muted">Pick your skills above first.</p>
          )}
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

export function EquipmentStep({ draft, update }: StepProps) {
  const cls = getClass(draft.classId);
  const bg = getBackground(draft.backgroundId);
  const kits = CLASS_EQUIPMENT[draft.classId] ?? [];
  const eq = draft.equipment;
  const set = (patch: Partial<NonNullable<CharacterInput["equipment"]>>) =>
    update({ equipment: { classKit: eq?.classKit ?? 0, background: eq?.background ?? "items", purchases: eq?.purchases ?? [], ...patch } });
  const stats = eq ? deriveStats(draft) : undefined;

  return (
    <div className="space-y-6">
      <StepHeader title="Choose starting equipment" text="Take each option's gear, or the gold to buy your own. Armor and weapons set your AC and attacks." />
      {cls && (
        <Section title={`${cls.name} equipment`}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {kits.map((kit, i) => (
              <ChoiceCard
                key={i}
                selected={!!eq && eq.classKit === i}
                onSelect={() => set({ classKit: i })}
                title={`Option ${String.fromCharCode(65 + i)}`}
                subtitle={kit.items.length ? undefined : "Gold only"}
              >
                {describeKit(kit)}
              </ChoiceCard>
            ))}
          </div>
        </Section>
      )}
      {bg && (
        <Section title={`${bg.name} equipment`}>
          <div className="grid gap-3 sm:grid-cols-2">
            <ChoiceCard selected={eq?.background === "items"} onSelect={() => set({ background: "items" })} title="Option A">
              {describeKit(bg.equipment)}
            </ChoiceCard>
            <ChoiceCard selected={eq?.background === "gold"} onSelect={() => set({ background: "gold" })} title="Option B" subtitle="Gold only">
              {BACKGROUND_GOLD} GP
            </ChoiceCard>
          </div>
        </Section>
      )}
      {eq && <Shop draft={draft} purchases={eq.purchases ?? []} onChange={(purchases) => set({ purchases })} />}
      {stats && (
        <Section title="Result">
          <p className="text-sm">
            <span className="font-semibold">AC {stats.armorClass}</span> <span className="text-muted">({stats.armorClassNote})</span>
            {" · "}
            <span className="font-semibold">{formatCoins(stats.gold)} left</span>
          </p>
          {stats.armorNotes.map((n) => (
            <p key={n} className="mt-1 text-sm text-danger">{n}</p>
          ))}
          <p className="mt-2 text-sm text-muted">
            Attacks: {stats.attacks.map((a) => `${a.name} ${a.attack !== undefined ? formatModifier(a.attack) : `DC ${a.save?.dc}`} (${a.damage})`).join(", ")}
          </p>
        </Section>
      )}
    </div>
  );
}

type Purchases = NonNullable<NonNullable<CharacterInput["equipment"]>["purchases"]>;

/** Spend starting gold: anything in the catalog at its listed price, or something else at a price you enter. */
function Shop({ draft, purchases, onChange }: { draft: CharacterInput; purchases: Purchases; onChange: (p: Purchases) => void }) {
  const [pick, setPick] = useState("");
  const picked = getGear(pick);
  const [custom, setCustom] = useState({ name: "", cost: "" });
  const gold = startingGold(draft);
  const left = Math.round((gold - goldSpent(draft)) * 100) / 100;
  const crafter = featIds(draft).includes("crafter");

  const add = (item: Purchases[number]) => {
    const existing = purchases.findIndex((p) => (item.id ? p.id === item.id : !p.id && p.name === item.name && p.cost === item.cost));
    if (existing >= 0) onChange(purchases.map((p, i) => (i === existing ? { ...p, quantity: Math.min(99, p.quantity + 1) } : p)));
    else onChange([...purchases, item]);
  };
  const addPicked = () => {
    if (picked) add({ id: picked.id, name: picked.name, cost: picked.cost, quantity: 1 });
    setPick("");
  };
  const addCustom = () => {
    const cost = Number(custom.cost);
    if (!custom.name.trim() || !Number.isFinite(cost) || cost < 0) return;
    add({ name: custom.name.trim(), cost, quantity: 1 });
    setCustom({ name: "", cost: "" });
  };
  const setQty = (i: number, q: number) => onChange(q <= 0 ? purchases.filter((_, j) => j !== i) : purchases.map((p, j) => (j === i ? { ...p, quantity: Math.min(99, q) } : p)));

  return (
    <Section title={`Spend your gold: ${formatCoins(left)} of ${formatCoins(gold)} left`}>
      {crafter && <p className="mb-2 text-sm text-muted">Crafter: 20% off every nonmagical item.</p>}
      <div className="flex flex-wrap gap-2">
        <GearPicker value={pick} onChange={setPick} />
        <button type="button" onClick={addPicked} disabled={!pick} className="rounded-md border border-border px-3 py-2 text-sm hover:border-accent disabled:opacity-50">
          Buy
        </button>
      </div>
      {picked && <p className="mt-1 text-xs text-muted">{picked.contents ? `Holds: ${packText(picked)}.` : picked.text}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        <input className={inputClass} placeholder="Something else" value={custom.name} maxLength={60} onChange={(e) => setCustom({ ...custom, name: e.target.value })} />
        <input className={`${inputBase} w-28`} placeholder="Price GP" inputMode="decimal" value={custom.cost} onChange={(e) => setCustom({ ...custom, cost: e.target.value })} />
        <button type="button" onClick={addCustom} className="rounded-md border border-border px-3 py-2 text-sm hover:border-accent">
          Add
        </button>
      </div>
      <p className="mt-1 text-xs text-muted">Use the second line only for things that aren&apos;t in the list.</p>
      {purchases.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1 text-sm">
          {purchases.map((p, i) => (
            <li key={`${p.id ?? p.name}-${i}`} className="flex items-center gap-2">
              <button type="button" aria-label={`One less ${p.name}`} onClick={() => setQty(i, p.quantity - 1)} className="h-6 w-6 rounded border border-border">−</button>
              <span className="w-6 text-center font-mono">{p.quantity}</span>
              <button type="button" aria-label={`One more ${p.name}`} onClick={() => setQty(i, p.quantity + 1)} className="h-6 w-6 rounded border border-border">+</button>
              <span>{getGear(p.id)?.bundle ? `${getGear(p.id)!.bundle} ` : ""}{p.name}</span>
              <span className="text-muted">{formatCoins(purchasePrice(draft, p))}</span>
            </li>
          ))}
        </ul>
      )}
      {left < 0 && <p className="mt-2 text-sm text-danger">That&apos;s more gold than you have.</p>}
    </Section>
  );
}

export function DetailsStep({ draft, update }: StepProps) {
  const cls = getClass(draft.classId);
  const count = languageCount(draft);
  const rareAllowed = cls?.bonusLanguages ?? 0;
  const rareChosen = draft.languages.filter((l) => (RARE_LANGUAGES as readonly string[]).includes(l)).length;
  const toggleLanguage = (lang: string) =>
    update({
      languages: draft.languages.includes(lang) ? draft.languages.filter((l) => l !== lang) : [...draft.languages, lang].slice(-count),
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

      <Section title="Languages" aside={`Common${cls?.languages?.length ? `, ${cls.languages.join(", ")}` : ""} + ${draft.languages.length} of ${count}`}>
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
              {rareAllowed > 0 && (
          <>
            <p className="mb-2 mt-4 text-xs uppercase tracking-wider text-muted">Rare languages (one allowed, from Thieves&apos; Cant)</p>
            <ChipPicker
              options={RARE_LANGUAGES}
              value={draft.languages.filter((l) => (RARE_LANGUAGES as readonly string[]).includes(l))}
              count={1}
              disabled={draft.languages.length >= count && rareChosen === 0 ? new Set(RARE_LANGUAGES) : new Set()}
              onChange={(picked) =>
                update({ languages: [...draft.languages.filter((l) => !(RARE_LANGUAGES as readonly string[]).includes(l)), ...picked] })
              }
            />
          </>
        )}
      </Section>

      <Section title="Backstory (optional)">
        <textarea className={`${inputClass} min-h-32`} maxLength={4000} value={draft.backstory ?? ""} onChange={(e) => update({ backstory: e.target.value || undefined })} />
      </Section>
    </div>
  );
}

// ---------------------------------------------------------------- Spells

export function SpellsStep({ draft, update }: StepProps) {
  const cls = getClass(draft.classId);
  const casting = cls?.spellcasting;
  const picks = draft.spells ?? { cantrips: [], prepared: [] };
  const sources = magicInitiateSources(draft);
  const setPicks = (patch: Partial<typeof picks>) => update({ spells: { ...picks, ...patch } });

  const tome = draft.classChoices?.invocation === "pact-of-the-tome";
  if (!casting && sources.length === 0 && !tome) {
    return (
      <div>
        <StepHeader title="Spells" text="Your character doesn't cast spells at level 1. Continue to the next step." />
      </div>
    );
  }

  const book = picks.spellbook ?? [];
  return (
    <div>
      <StepHeader title="Choose spells" text="Pick the spells your character starts with. You can swap prepared spells as you level up." />

      {casting && (
        <>
          {casting.cantrips > 0 && (
            <Section title={`${casting.list} cantrips`} aside={`${picks.cantrips.length} of ${cantripCount(draft)}`}>
              <SpellPicker spells={spellsFor(casting.list, 0)} value={picks.cantrips} count={cantripCount(draft)} onChange={(cantrips) => setPicks({ cantrips })} />
            </Section>
          )}
          {casting.spellbook ? (
            <>
              <Section title="Spellbook (level 1)" aside={`${book.length} of ${casting.spellbook}`}>
                <SpellPicker
                  spells={spellsFor(casting.list, 1)}
                  value={book}
                  count={casting.spellbook}
                  onChange={(spellbook) => setPicks({ spellbook, prepared: picks.prepared.filter((id) => spellbook.includes(id)) })}
                />
              </Section>
              <Section title="Prepared from your spellbook" aside={`${picks.prepared.length} of ${casting.prepared}`}>
                {book.length ? (
                  <SpellPicker spells={book.map((id) => getSpell(id)!).filter(Boolean)} value={picks.prepared} count={casting.prepared} onChange={(prepared) => setPicks({ prepared })} />
                ) : (
                  <p className="text-sm text-muted">Fill your spellbook first.</p>
                )}
              </Section>
            </>
          ) : (
            <Section title={`${casting.list} level 1 spells (prepared)`} aside={`${picks.prepared.length} of ${casting.prepared}`}>
              <SpellPicker
                spells={spellsFor(casting.list, 1).filter((s) => !casting.alwaysPrepared?.includes(s.id))}
                value={picks.prepared}
                count={casting.prepared}
                onChange={(prepared) => setPicks({ prepared })}
              />
            </Section>
          )}
          {casting.alwaysPrepared?.length ? (
            <p className="mt-3 text-sm text-muted">
              Always prepared (free): {casting.alwaysPrepared.map((id) => getSpell(id)?.name).join(", ")}.
            </p>
          ) : null}
        </>
      )}

      {sources.map((src) => {
        const pick = draft.magicInitiate?.[src.key] ?? { cantrips: [] };
        const setMi = (patch: Partial<typeof pick>) => update({ magicInitiate: { ...draft.magicInitiate, [src.key]: { ...pick, ...patch } } });
        return (
          <div key={src.key}>
            <Section title={`Magic Initiate (${src.list}) cantrips · ${src.label}`} aside={`${pick.cantrips.length} of 2`}>
              <SpellPicker spells={spellsFor(src.list, 0)} value={pick.cantrips} count={2} onChange={(cantrips) => setMi({ cantrips })} />
            </Section>
            <Section title={`Magic Initiate (${src.list}) level 1 spell`} aside={`${pick.spell ? 1 : 0} of 1`}>
              <SpellPicker spells={spellsFor(src.list, 1)} value={pick.spell ? [pick.spell] : []} count={1} onChange={(ids) => setMi({ spell: ids.at(-1) })} />
            </Section>
            <Section title={`Magic Initiate (${src.list}) spellcasting ability`}>
              <CastingAbilityPicker value={pick.ability} onChange={(ability) => setMi({ ability })} />
            </Section>
          </div>
        );
      })}

      {draft.classChoices?.invocation === "pact-of-the-tome" && (
        <>
          <Section title="Book of Shadows: cantrips (any class)" aside={`${(draft.tomeSpells?.cantrips ?? []).length} of 3`}>
            <SpellPicker
              spells={SPELLS.filter((sp) => sp.level === 0)}
              value={draft.tomeSpells?.cantrips ?? []}
              count={3}
              onChange={(cantrips) => update({ tomeSpells: { rituals: draft.tomeSpells?.rituals ?? [], cantrips } })}
            />
          </Section>
          <Section title="Book of Shadows: level 1 Ritual spells (any class)" aside={`${(draft.tomeSpells?.rituals ?? []).length} of 2`}>
            <SpellPicker
              spells={SPELLS.filter((sp) => sp.level === 1 && sp.ritual)}
              value={draft.tomeSpells?.rituals ?? []}
              count={2}
              onChange={(rituals) => update({ tomeSpells: { cantrips: draft.tomeSpells?.cantrips ?? [], rituals } })}
            />
          </Section>
        </>
      )}
    </div>
  );
}

export function SpellPicker({ spells, value, count, onChange }: { spells: Spell[]; value: string[]; count: number; onChange: (ids: string[]) => void }) {
  const full = value.length >= count;
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {spells.map((sp) => {
        const selected = value.includes(sp.id);
        // A single pick swaps instead of blocking, so changing your mind is one click.
        const blocked = !selected && full && count !== 1;
        return (
          <div key={sp.id} className="relative flex">
          <button
            type="button"
            disabled={blocked}
            aria-pressed={selected}
            onClick={() => onChange(selected ? value.filter((id) => id !== sp.id) : count === 1 ? [sp.id] : [...value, sp.id])}
            className={`flex w-full flex-col items-start rounded-lg border p-3 pb-8 text-left text-sm transition-colors ${
              selected ? "border-accent bg-surface-2" : blocked ? "cursor-not-allowed border-border opacity-40" : "border-border hover:border-muted"
            }`}
          >
            <span className="flex w-full items-baseline justify-between gap-2">
              <span className="font-semibold">{sp.name}</span>
              <span className="flex shrink-0 gap-1 text-[10px] uppercase tracking-wider">
                {sp.concentration && <span className="rounded bg-surface px-1 text-muted" title="Concentration">C</span>}
                {sp.ritual && <span className="rounded bg-surface px-1 text-muted" title="Ritual">R</span>}
              </span>
            </span>
            <span className="text-xs text-muted">
              {sp.level ? `Level ${sp.level} · ` : ""}
              {sp.school} · {sp.castingTime} · {sp.range}
            </span>
            <span className="mt-1 text-xs text-muted">{sp.summary}</span>
          </button>
          {/* Outside the pick button, so reading a spell never picks it (and works when the list is full). */}
          <SpellInfo id={sp.id} className="absolute bottom-1.5 left-2 rounded px-1 py-0.5 text-xs font-semibold text-accent hover:underline" />
          </div>
        );
      })}
    </div>
  );
}
