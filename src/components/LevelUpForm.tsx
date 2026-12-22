"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { levelUp, undoLevel } from "@/app/characters/actions";
import { advanceCurrent, classView, effectiveInput, levelFeats, levelOf, ritualCasterSpells, subclassOf, type EffectiveInput, type LevelFeatPick, type LevelUp, type NewClassPicks } from "@/lib/character/advancement";
import {
  bonusCantripFor,
  checkLevelUp,
  classOptions,
  multiclassEnabled,
  currentScores,
  featOptions,
  lessonsDue,
  levelUpPlan,
  newClassMasteryOptions,
  savantPicks,
  subclassFeatures,
  unusedMagicInitiateLists,
  withDefaults,
  type LevelUpPlan,
} from "@/lib/character/levelUp";
import { alwaysPrepared, castingFor, classSpellLists, classSpellPool } from "@/lib/character/prepare";
import { allTools, classesAt, deriveStats, fightingStyles, knownLanguages, proficientSkills } from "@/lib/character/rules";
import type { Character } from "@/lib/character/schema";
import { formatModifier } from "@/lib/character/scores";
import {
  ABILITIES,
  ABILITY_NAMES,
  SKILLS,
  SKILL_INFO,
  TOOLS,
  TOOLS_BY_KIND,
  CLASS_CHOICE_INFO,
  STANDARD_LANGUAGES,
  RARE_LANGUAGES,
  getFeat,
  getClass,
  getSpecies,
  getSpell,
  getSubclass,
  SPELLS,
  spellsFor,
  subclassesFor,
  type Ability,
  type LevelFeat,
  type Spell,
} from "@/lib/rules";
import { LevelChoices } from "./levelup/Choices";
import { FilteredPicker } from "./levelup/FilteredPicker";
import { GeneralFeatPicks } from "./levelup/GeneralFeatPicks";
import { SpellPicker } from "./wizard/steps";

const box = "rounded-xl border border-border bg-surface p-4";

/**
 * Keep a Wizard's spell picks consistent after any change: no spell written twice (already in the book, or
 * picked both as a level spell and a Savant spell), and prepared picks only from the book as it will be
 * (picking another subclass clears its Savant spells, and any picks prepared from them).
 */
function tidySpells(view: EffectiveInput, c: LevelUp): LevelUp {
  if (!c.spellbook && !c.freeSpells) return c;
  const book = new Set(view.spells?.spellbook ?? []);
  const unique = (ids: string[] | undefined, taken: Set<string>) => ids && [...new Set(ids)].filter((id) => !taken.has(id));
  const spellbook = unique(c.spellbook, book);
  const freeSpells = unique(c.freeSpells, new Set([...book, ...(spellbook ?? [])]));
  const after = new Set([...book, ...(spellbook ?? []), ...(freeSpells ?? [])]);
  const prepared = c.prepared && [...new Set(c.prepared)].filter((id) => after.has(id));
  return { ...c, ...(spellbook ? { spellbook } : {}), ...(freeSpells ? { freeSpells } : {}), ...(prepared ? { prepared } : {}) };
}
const select = "rounded-md border border-border bg-surface-2 px-2 py-1.5 text-sm";

/** Gain one level: every choice the class asks for at that level, checked live with the server's rules. */
export function LevelUpForm({ character }: { character: Character }) {
  const router = useRouter();
  const advancement = useMemo(() => character.advancement ?? [], [character.advancement]);
  const eff = useMemo(() => effectiveInput(character, advancement, character.current), [character, advancement]);
  const level = levelOf(advancement);
  const [choice, setChoice] = useState<LevelUp>({ classId: character.classId });
  const cls = getClass(choice.classId);
  const plan = levelUpPlan(eff, choice.subclass, choice.classId, choice.newClass);
  // The character seen through the class gaining the level (see classView).
  const view = classView(eff, choice.classId);
  const classes = classesAt(eff, level);
  const options = classOptions(eff);
  const [hpMode, setHpMode] = useState<"fixed" | "roll">("fixed");
  const [serverErrors, setServerErrors] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  const set = (patch: Partial<LevelUp>) => {
    setServerErrors([]);
    setChoice((c) => tidySpells(classView(eff, c.classId), { ...c, ...patch }));
  };

  const undo = () => {
    if (!window.confirm(`Undo level ${level}? Its choices are removed, and prepared spells and cantrips go back to your picks.`)) return;
    startTransition(async () => {
      const res = await undoLevel(character.id);
      if (!res.ok) setServerErrors([res.error ?? "Couldn't undo."]);
      else router.refresh();
    });
  };

  const pickClass = (classId: string) => {
    setServerErrors([]);
    setChoice({ classId });
  };

  if (!plan || !cls) {
    return (
      <div className={box}>
        <h1 className="font-display text-2xl font-bold">{level >= 20 ? "Level 20 reached" : "Leveling up isn't available"}</h1>
        <p className="mt-1 text-sm text-muted">
          {level >= 20 ? `${character.name} is at the highest level.` : `${cls?.name ?? "This class"} can't gain a level right now.`}
        </p>
        {level < 20 && <ClassPicker options={options} value={choice.classId} onChange={pickClass} />}
        {level > 1 && <UndoButton level={level} onClick={undo} pending={pending} />}
      </div>
    );
  }

  const full = withDefaults(eff, { ...choice, hpRoll: hpMode === "roll" ? choice.hpRoll : undefined });
  const errors = checkLevelUp(eff, full);
  const before = deriveStats(eff, level);
  const nextCurrent = advanceCurrent(character.current, full, character.classId);
  const after = errors.length ? undefined : deriveStats(effectiveInput(character, [...advancement, full], nextCurrent), plan.characterLevel);

  const subclassId = plan.subclass ? choice.subclass : subclassOf(view);
  const savant = savantPicks(subclassId, plan);
  const bonus = bonusCantripFor(view, subclassId, plan.level);
  const casting = castingFor(plan.castingKey);
  const list = casting?.list;
  const book = new Set(view.spells?.spellbook ?? []);
  const known = new Set(view.spells?.cantrips ?? []);
  const prepared = new Set(view.spells?.prepared ?? []);
  const wizardSpells = (max: number, test: (s: Spell) => boolean = () => true) =>
    list ? Array.from({ length: max }, (_, i) => spellsFor(list, i + 1)).flat().filter(test) : [];
  const bookAfter = [...new Set([...book, ...(choice.spellbook ?? []), ...(choice.freeSpells ?? [])])];
  const always = new Set(alwaysPrepared(view, plan.level));
  const newFeatures = [...plan.features.filter((f) => f.name !== "Wizard Subclass"), ...subclassFeatures(subclassId, plan.level)];
  const multiclass = classes.length > 1 || plan.newClass;
  const classLine = (list: { name: string; level: number }[]) => list.map((c) => `${c.name} ${c.level}`).join(" / ");
  const nowLine = classLine(classes.map((c) => ({ name: getClass(c.view.classId)?.name ?? c.view.classId, level: c.level })));
  const nextLine = classLine([
    ...classes.map((c) => ({ name: getClass(c.view.classId)?.name ?? c.view.classId, level: c.view.classId === plan.classId ? plan.level : c.level })),
    ...(plan.newClass ? [{ name: cls.name, level: 1 }] : []),
  ]);
  const lessons = lessonsDue(choice);
  const setLesson = (pick: LevelFeatPick) => set({ lessons: [...(choice.lessons ?? []).filter((d) => d.id !== pick.id && lessons.includes(d.id)), pick] });
  // HP for this level: the roll (or fixed value) + Con, at least 1, + per-level bonuses (Dwarven Toughness, Tough).
  const perLevelExtra = (getSpecies(eff.speciesId)?.hpPerLevel ?? 0) + (before.feats.includes("tough") ? 2 : 0);
  const hpGain = (roll: number) => Math.max(1, roll + before.modifiers.con) + perLevelExtra;

  const submit = () =>
    startTransition(async () => {
      const res = await levelUp(character.id, full);
      if (!res.ok) return setServerErrors(res.errors ?? ["Couldn't level up."]);
      const next = res.next ?? `/characters/${character.id}`;
      // Building to a starting level: the same page again for the next level.
      if (next.endsWith("/level-up")) {
        window.scrollTo({ top: 0, behavior: "smooth" });
        router.refresh();
      } else {
        router.push(next);
        router.refresh();
      }
    });

  const goal = character.build;
  return (
    <div className="flex flex-col gap-4">
      {goal && goal.targetLevel > character.level && (
        <div className="rounded-xl border border-accent/50 bg-accent/10 p-3 text-sm">
          <div className="font-semibold">
            Building a level {goal.targetLevel} character: level {character.level + 1} of {goal.targetLevel}
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full bg-accent" style={{ width: `${(character.level / goal.targetLevel) * 100}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted">
            Each level is gained the normal way, with its choices. When you reach level {goal.targetLevel} you get the XP for it
            {goal.extraGold ? " and the extra starting money" : ""}
            {goal.campaignId ? ", then go back to the campaign" : ""}. You can stop and come back: the sheet has a &ldquo;Continue to level {goal.targetLevel}&rdquo; button.
          </p>
        </div>
      )}
      <header className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-surface-2 via-surface to-background p-5">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-60 w-60 rounded-full bg-accent/15 blur-3xl" />
        <p className="relative text-xs font-semibold uppercase tracking-[0.2em] text-accent">Level up</p>
        <h1 className="relative font-display text-3xl font-bold">
          {multiclass ? (
            <>
              {character.name}: {nowLine} <span className="text-accent">→ {nextLine}</span>
            </>
          ) : (
            <>
              {character.name}: {cls.name} {level} <span className="text-accent">→ {plan.level}</span>
            </>
          )}
        </h1>
        {multiclass && <p className="relative text-sm text-muted">Character level {level} → {plan.characterLevel}</p>}
        <div className="relative mt-3 flex flex-wrap gap-2 text-sm">
          <Gain label="Proficiency" from={formatModifier(before.proficiencyBonus)} to={after && formatModifier(after.proficiencyBonus)} />
          <Gain label="Max HP" from={before.maxHp} to={after?.maxHp} />
          <Gain label="Hit Dice" from={before.hitDice.map((h) => `${h.count}d${h.die}`).join(" + ")} to={after?.hitDice.map((h) => `${h.count}d${h.die}`).join(" + ")} />
          {plan.maxSpellLevel > 0 && <Gain label="Spell slots" from={before.spellSlots.map((s) => s.count).join("/")} to={after?.spellSlots.map((s) => s.count).join("/")} />}
        </div>
        {newFeatures.length > 0 && (
          <ul className="relative mt-4 grid gap-2 sm:grid-cols-2">
            {newFeatures.map((f) => (
              <li key={f.name} className="rounded-lg bg-black/25 p-3 text-sm ring-1 ring-white/5">
                <div className="font-semibold">{f.name}</div>
                <p className="text-xs text-muted">{f.description}</p>
              </li>
            ))}
          </ul>
        )}
      </header>

      {/* With multiclassing off, a single-class character has nothing to choose here. */}
      {level < 20 && (multiclassEnabled() || options.filter((o) => o.level > 0).length > 1) && (
        <Section title="Class" note={multiclassEnabled() ? "Gain this level in one of your classes, or start a new one (multiclassing: 13 or more in the primary ability of the new class and of every class you have)." : "Gain this level in one of your classes."}>
          <ClassPicker options={options} value={choice.classId} onChange={pickClass} />
        </Section>
      )}

      {plan.newClass && plan.firstLevel && (
        <NewClassSection eff={view} plan={plan} value={choice.newClass ?? {}} onChange={(newClass) => set({ newClass, cantrips: [] })} />
      )}

      <Section title="Hit Points" note={`Roll a d${plan.hitDie} or take the fixed ${plan.fixedHp}, then add your Constitution modifier (${formatModifier(before.modifiers.con)}), at least 1.`}>
        <div className="flex flex-wrap items-center gap-2">
          <Toggle on={hpMode === "fixed"} onClick={() => setHpMode("fixed")}>Fixed: +{hpGain(plan.fixedHp)} HP</Toggle>
          <Toggle on={hpMode === "roll"} onClick={() => setHpMode("roll")}>Roll d{plan.hitDie}</Toggle>
          {hpMode === "roll" && (
            <>
              <button type="button" className={select} onClick={() => set({ hpRoll: 1 + Math.floor(Math.random() * plan.hitDie) })}>
                🎲 Roll
              </button>
              <input
                type="number"
                min={1}
                max={plan.hitDie}
                aria-label="Your roll"
                value={choice.hpRoll ?? ""}
                onChange={(e) => set({ hpRoll: e.target.value ? Number(e.target.value) : undefined })}
                className={`${select} w-20 text-center`}
              />
              {choice.hpRoll && <span className="text-sm">→ +{hpGain(choice.hpRoll)} HP</span>}
            </>
          )}
        </div>
      </Section>

      {plan.subclass && (
        <Section title={`${cls.name} subclass`} note="Your specialization: its features come at levels 3, 6, 10 and 14.">
          <div className="grid gap-3 sm:grid-cols-2">
            {subclassesFor(cls.id).map((sub) => (
              <button
                key={sub.id}
                type="button"
                aria-pressed={choice.subclass === sub.id}
                onClick={() => set({ subclass: sub.id, freeSpells: [], bonusCantrip: undefined })}
                className={`flex flex-col items-start gap-1 rounded-xl border p-4 text-left transition-colors ${choice.subclass === sub.id ? "border-accent bg-surface-2" : "border-border hover:border-muted"}`}
              >
                <span className="font-display text-lg font-semibold">{sub.name}</span>
                <span className="text-xs text-muted">{sub.description}</span>
                <span className="mt-1 text-xs">{sub.features.map((f) => `${f.level}: ${f.name}`).join(" · ")}</span>
              </button>
            ))}
          </div>
        </Section>
      )}

      <LevelChoices eff={view} plan={plan} subclassId={subclassId} choice={choice} set={set} Section={Section} />

      {lessons.map((id) => {
        const feat = getFeat(id)!;
        const value = choice.lessons?.find((d) => d.id === id) ?? { id };
        return (
          <Section key={id} title={`Lessons of the First Ones: ${feat.name}`} note={feat.description}>
            <FeatPicks eff={view} featId={id} value={value} onChange={setLesson} />
          </Section>
        );
      })}

      {plan.feat && <FeatSection eff={view} plan={plan} value={choice.feat} onChange={(feat) => set({ feat })} />}

      {plan.cantrips > 0 && list && (
        <Section title="New cantrip" note={`Learn ${plan.cantrips} more ${list} cantrip${plan.cantrips > 1 ? "s" : ""}.`} count={[choice.cantrips?.length ?? 0, plan.cantrips]}>
          <SpellPicker spells={spellsFor(list, 0).filter((s) => !known.has(s.id))} value={choice.cantrips ?? []} count={plan.cantrips} onChange={(cantrips) => set({ cantrips })} />
        </Section>
      )}

      {bonus && (
        <Section title={`Free cantrip (${getSubclass(subclassId)?.name})`} note={bonus.known ? `You already know ${getSpell(bonus.spell)?.name}, so choose another ${list} cantrip. It doesn't count against your cantrips.` : `You learn ${getSpell(bonus.spell)?.name}. It doesn't count against your cantrips.`}>
          {bonus.known && list ? (
            <SpellPicker spells={spellsFor(list, 0).filter((s) => !known.has(s.id) && !(choice.cantrips ?? []).includes(s.id))} value={choice.bonusCantrip ? [choice.bonusCantrip] : []} count={1} onChange={([id]) => set({ bonusCantrip: id })} />
          ) : (
            <p className="text-sm">✓ {getSpell(bonus.spell)?.name}</p>
          )}
        </Section>
      )}

      {plan.spellbook > 0 && (
        <Section title="Spellbook" note={`Write ${plan.spellbook} ${list} spells of level ${plan.maxSpellLevel} or lower into your spellbook.`} count={[choice.spellbook?.length ?? 0, plan.spellbook]}>
          <FilteredPicker
            spells={wizardSpells(plan.maxSpellLevel, (s) => !book.has(s.id) && !(choice.freeSpells ?? []).includes(s.id))}
            value={choice.spellbook ?? []}
            count={plan.spellbook}
            onChange={(spellbook) => set({ spellbook, prepared: (choice.prepared ?? []).filter((id) => book.has(id) || spellbook.includes(id) || (choice.freeSpells ?? []).includes(id)) })}
          />
        </Section>
      )}

      {savant && (
        <Section title={`${savant.school} Savant`} note={`Add ${savant.count} ${list} ${savant.school} spell${savant.count > 1 ? "s" : ""} of level ${savant.maxLevel} or lower to your spellbook for free.`} count={[choice.freeSpells?.length ?? 0, savant.count]}>
          <FilteredPicker
            spells={wizardSpells(savant.maxLevel, (s) => s.school === savant.school && !book.has(s.id) && !(choice.spellbook ?? []).includes(s.id))}
            value={choice.freeSpells ?? []}
            count={savant.count}
            onChange={(freeSpells) => set({ freeSpells })}
          />
        </Section>
      )}

      {plan.prepared > 0 && (
        <Section
          title="Prepare more spells"
          note={`Your prepared list grows by ${plan.prepared}. ${casting?.spellbook ? "Choose from your spellbook, including spells you just added." : `Choose ${classSpellLists(plan.castingKey, plan.level).join(", ")} spells you have slots for.`}`}
          count={[choice.prepared?.length ?? 0, plan.prepared]}
        >
          <FilteredPicker
            spells={(casting?.spellbook ? bookAfter.flatMap((id) => getSpell(id) ?? []) : classSpellPool(plan.castingKey, plan.level, plan.maxSpellLevel)).filter(
              (s) => s.level >= 1 && s.level <= plan.maxSpellLevel && !prepared.has(s.id) && !always.has(s.id) && choice.swaps?.spell?.[1] !== s.id,
            )}
            value={choice.prepared ?? []}
            count={plan.prepared}
            onChange={(p) => set({ prepared: p })}
          />
        </Section>
      )}

      {plan.spellMastery && (
        <Section title="Spell Mastery" note="A level 1 and a level 2 spell from your spellbook with a casting time of an action: always prepared, castable at their lowest level without a slot.">
          {[1, 2].map((lvl, i) => (
            <div key={lvl} className="mb-3">
              <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">Level {lvl}</div>
              <SpellPicker
                spells={bookAfter.flatMap((id) => getSpell(id) ?? []).filter((s) => s.level === lvl && s.castingTime === "Action")}
                value={choice.spellMastery?.[i] ? [choice.spellMastery[i]] : []}
                count={1}
                onChange={([id]) => { const m = [...(choice.spellMastery ?? ["", ""])]; m[i] = id ?? ""; set({ spellMastery: m }); }}
              />
            </div>
          ))}
        </Section>
      )}

      {plan.ritualSpell && (
        <Section title="Ritual Caster" note="Your Proficiency Bonus rises: one more level 1 Ritual spell, always prepared." count={[choice.ritualSpell ? 1 : 0, 1]}>
          <FilteredPicker
            spells={SPELLS.filter((s) => s.level === 1 && s.ritual && !ritualCasterSpells(eff).includes(s.id))}
            value={choice.ritualSpell ? [choice.ritualSpell] : []}
            count={1}
            onChange={(ids) => set({ ritualSpell: ids.at(-1) })}
          />
        </Section>
      )}
      {plan.signatureSpells && (
        <Section title="Signature Spells" note="Two level 3 spells from your spellbook: always prepared, and each castable once at level 3 without a slot per Short or Long Rest." count={[choice.signatureSpells?.length ?? 0, 2]}>
          <SpellPicker spells={bookAfter.flatMap((id) => getSpell(id) ?? []).filter((s) => s.level === 3)} value={choice.signatureSpells ?? []} count={2} onChange={(signatureSpells) => set({ signatureSpells })} />
        </Section>
      )}

      <div className={`${box} sticky bottom-2 z-10 flex flex-wrap items-center gap-3 shadow-lg`}>
        <div className="min-w-0 flex-1 text-sm">
          {serverErrors.length > 0 ? (
            <ul className="text-danger">{serverErrors.map((e) => <li key={e}>{e}</li>)}</ul>
          ) : errors.length ? (
            <span className="text-muted">Still to do: {errors[0]}{errors.length > 1 ? ` (+${errors.length - 1} more)` : ""}</span>
          ) : (
            <span className="text-success">
              Ready: {character.name} becomes {multiclass ? `a level ${plan.characterLevel} character (${nextLine})` : `a level ${plan.level} ${cls.name}`}.
            </span>
          )}
        </div>
        {level > 1 && <UndoButton level={level} onClick={undo} pending={pending} />}
        <button
          type="button"
          disabled={errors.length > 0 || pending}
          onClick={submit}
          className="rounded-lg bg-accent px-5 py-2 text-sm font-bold text-background shadow-[0_0_20px] shadow-accent/40 hover:bg-accent-strong disabled:opacity-40 disabled:shadow-none"
        >
          {pending ? "Saving…" : `Become level ${plan.characterLevel}`}
        </button>
      </div>
    </div>
  );
}

function FeatSection({
  eff,
  plan,
  value,
  onChange,
}: {
  eff: ReturnType<typeof effectiveInput>;
  plan: NonNullable<ReturnType<typeof levelUpPlan>>;
  value?: LevelFeatPick;
  onChange: (feat: LevelFeatPick | undefined) => void;
}) {
  const options = featOptions(eff, plan);
  const feat = options.find((f) => f.id === value?.id);
  const asi = feat && "asi" in feat ? (feat as LevelFeat).asi : undefined;
  const scores = currentScores(eff);
  const allowed = asi ? (asi.abilities === "any" ? [...ABILITIES] : asi.abilities) : [];
  const picks = Object.entries(value?.asi ?? {}).flatMap(([a, n]) => Array(n).fill(a) as Ability[]);
  const setAsi = (first?: Ability, second?: Ability) => {
    const out: Partial<Record<Ability, number>> = {};
    for (const a of [first, second]) if (a) out[a] = (out[a] ?? 0) + 1;
    onChange({ ...value!, asi: out });
  };
  const groups: [string, typeof options][] = [
    ["Epic Boons", options.filter((f) => f.category === "epicBoon")],
    ["General", options.filter((f) => f.category === "general")],
    ["Origin", options.filter((f) => f.category === "origin")],
    ["Fighting Style", options.filter((f) => f.category === "fightingStyle")],
  ];

  return (
    <Section title={plan.feat === "boon" ? "Epic Boon" : "Ability Score Improvement"} note={plan.feat === "boon" ? "An Epic Boon, or another feat you qualify for. Boon of Spell Recall is recommended." : "The Ability Score Improvement feat, or another feat you qualify for."}>
      <select aria-label="Feat" value={value?.id ?? ""} onChange={(e) => onChange(e.target.value ? { id: e.target.value } : undefined)} className={`${select} w-full sm:w-auto`}>
        <option value="">Choose a feat…</option>
        {groups.filter(([, fs]) => fs.length).map(([label, fs]) => (
          <optgroup key={label} label={label}>
            {fs.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </optgroup>
        ))}
      </select>
      {feat && <p className="mt-2 text-sm text-muted">{feat.description}</p>}

      {asi && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          {[0, ...(asi.split ? [1] : [])].map((i) => (
            <select key={i} aria-label={`Increase ${i + 1}`} value={picks[i] ?? ""} onChange={(e) => (i === 0 ? setAsi(e.target.value as Ability, picks[1]) : setAsi(picks[0], e.target.value as Ability))} className={select}>
              <option value="">{i === 0 ? "+1 to…" : "and +1 to…"}</option>
              {allowed.map((a) => <option key={a} value={a}>{ABILITY_NAMES[a]} ({scores[a]})</option>)}
            </select>
          ))}
          {asi.split && <span className="text-xs text-muted">Pick the same score twice for +2. Max {asi.max}.</span>}
        </div>
      )}

      {feat && <FeatPicks eff={eff} featId={feat.id} value={value!} onChange={onChange} />}
      {feat && "picks" in feat && feat.picks && (
        <GeneralFeatPicks
          eff={eff}
          spec={feat.picks}
          characterLevel={plan.characterLevel}
          takenTypes={feat.id === "elemental-adept" ? levelFeats(eff).filter((f) => f.pick.id === feat.id).flatMap((f) => f.pick.damageTypes ?? []) : []}
          value={value!}
          onChange={onChange}
        />
      )}
    </Section>
  );
}

/** The picks some Origin feats need: Skilled, Magic Initiate, Crafter and Musician. */
function FeatPicks({ eff, featId, value, onChange }: { eff: EffectiveInput; featId: string; value: LevelFeatPick; onChange: (f: LevelFeatPick) => void }) {
  if (featId === "skilled") return <SkilledPicker eff={eff} value={value} onChange={onChange} />;
  if (featId === "magic-initiate") return <MagicInitiatePicker eff={eff} value={value} onChange={onChange} />;
  const kind = featId === "crafter" ? "artisan" : featId === "musician" ? "instrument" : null;
  if (!kind) return null;
  const have = new Set(allTools(eff));
  const tools = value.tools ?? [];
  const toggle = (t: string) => onChange({ ...value, tools: tools.includes(t) ? tools.filter((x) => x !== t) : tools.length < 3 ? [...tools, t] : tools });
  return (
    <div className="mt-3 flex flex-col gap-2 text-sm">
      <span className="text-xs text-muted">Choose 3 {kind === "artisan" ? "Artisan's Tools" : "Musical Instruments"} ({tools.length}/3).</span>
      <div className="flex flex-wrap gap-1.5">
        {(getFeat(featId)?.toolChoice?.from ?? TOOLS_BY_KIND[kind]).filter((t) => !have.has(t)).map((t) => <Toggle key={t} on={tools.includes(t)} onClick={() => toggle(t)}>{t}</Toggle>)}
      </div>
    </div>
  );
}

/** Which class gains the level: the character's own classes, and new ones it qualifies for. */
function ClassPicker({ options, value, onChange }: { options: ReturnType<typeof classOptions>; value: string; onChange: (classId: string) => void }) {
  const mine = options.filter((o) => o.level > 0);
  const others = options.filter((o) => o.level === 0);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {mine.map((o) => (
          <Toggle key={o.classId} on={value === o.classId} disabled={!o.open} onClick={() => onChange(o.classId)}>{o.name} {o.level} → {o.level + 1}</Toggle>
        ))}
      </div>
      {multiclassEnabled() && <select aria-label="Start a new class" value={others.some((o) => o.classId === value) ? value : ""} onChange={(e) => e.target.value && onChange(e.target.value)} className={`${select} w-full sm:w-auto`}>
        <option value="">Multiclass: start a new class…</option>
        {others.map((o) => (
          <option key={o.classId} value={o.classId} disabled={!o.open}>
            {o.name}{o.reason ? ` (${o.reason})` : ""}
          </option>
        ))}
      </select>}
    </div>
  );
}

/** A new class's level 1: the traits it gives a multiclass character, and its level 1 picks. */
function NewClassSection({ eff, plan, value, onChange }: { eff: EffectiveInput; plan: LevelUpPlan; value: NewClassPicks; onChange: (v: NewClassPicks) => void }) {
  const fl = plan.firstLevel!;
  const cls = getClass(plan.classId)!;
  const prof = proficientSkills(eff);
  const expert = new Set(eff.expertise ?? []);
  const set = (patch: Partial<NewClassPicks>) => onChange({ ...value, ...patch });
  const skills = value.skills ?? [];
  const profAfter = new Set([...prof, ...skills]);
  const masteries = value.weaponMasteries ?? [];
  const masteryOptions = fl.weaponMastery ? newClassMasteryOptions(eff, plan.classId) : [];
  const styles = fightingStyles(eff);
  const known = new Set(knownLanguages(eff));
  const toggle = <T extends string>(arr: T[], x: T, max: number) => (arr.includes(x) ? arr.filter((y) => y !== x) : arr.length < max ? [...arr, x] : max === 1 ? [x] : arr);
  return (
    <Section title={`New class: ${cls.name}`} note={`As a multiclass ${cls.name} you gain its Hit Point Die, its level 1 features and only some of its starting training (no saving throw proficiencies).`}>
      <div className="flex flex-col gap-4 text-sm">
        {fl.skill && (
          <div>
            <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">One skill{fl.skill.length < SKILLS.length ? ` from the ${cls.name} list` : ""}</div>
            <div className="flex flex-wrap gap-1.5">
              {fl.skill.filter((sk) => !prof.has(sk)).map((sk) => <Toggle key={sk} on={skills.includes(sk)} onClick={() => set({ skills: toggle(skills, sk, 1) })}>{SKILL_INFO[sk].name}</Toggle>)}
            </div>
          </div>
        )}
        {fl.instrument && (
          <label className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">One Musical Instrument</span>
            <select value={value.tools?.[0] ?? ""} onChange={(e) => set({ tools: e.target.value ? [e.target.value] : [] })} className={select}>
              <option value="">Choose…</option>
              {TOOLS_BY_KIND.instrument.filter((t) => !allTools(eff).includes(t)).map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
        )}
        {fl.level1Choices.map((kind) => {
          const info = CLASS_CHOICE_INFO[kind];
          return (
            <div key={kind}>
              <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">{info.label}</div>
              <div className="grid gap-2 sm:grid-cols-2">
                {info.options.filter((o) => kind !== "fightingStyle" || !styles.has(o.id)).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    aria-pressed={value.classChoices?.[kind] === o.id}
                    onClick={() => set({ classChoices: { ...value.classChoices, [kind]: o.id }, ...(kind === "invocation" && o.id !== "pact-of-the-tome" ? { tomeSpells: undefined } : {}) })}
                    className={`flex flex-col items-start rounded-lg border p-3 text-left ${value.classChoices?.[kind] === o.id ? "border-accent bg-surface-2" : "border-border hover:border-muted"}`}
                  >
                    <span className="font-semibold">{o.name}</span>
                    <span className="text-xs text-muted">{o.description}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        {value.classChoices?.invocation === "pact-of-the-tome" && (
          <div className="flex flex-col gap-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted">Book of Shadows: 3 cantrips and 2 level 1 Ritual spells, from any class</div>
            <FilteredPicker spells={spellsAll(0)} value={value.tomeSpells?.cantrips ?? []} count={3} onChange={(cantrips) => set({ tomeSpells: { cantrips, rituals: value.tomeSpells?.rituals ?? [] } })} />
            <FilteredPicker spells={spellsAll(1).filter((sp) => sp.ritual)} value={value.tomeSpells?.rituals ?? []} count={2} onChange={(rituals) => set({ tomeSpells: { cantrips: value.tomeSpells?.cantrips ?? [], rituals } })} />
          </div>
        )}
        {fl.expertise > 0 && (
          <div>
            <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">Expertise: {fl.expertise} skills you&apos;re proficient in</div>
            <div className="flex flex-wrap gap-1.5">
              {SKILLS.filter((sk) => profAfter.has(sk) && !expert.has(sk)).map((sk) => (
                <Toggle key={sk} on={(value.expertise ?? []).includes(sk)} onClick={() => set({ expertise: toggle(value.expertise ?? [], sk, fl.expertise) })}>{SKILL_INFO[sk].name}</Toggle>
              ))}
            </div>
          </div>
        )}
        {fl.weaponMastery && (
          <div>
            <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">Weapon Mastery: {fl.weaponMastery.count} more kinds of weapons</div>
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: fl.weaponMastery.count }, (_, i) => (
                <select key={i} aria-label={`Weapon Mastery ${i + 1}`} value={masteries[i] ?? ""} onChange={(e) => { const next = [...masteries]; next[i] = e.target.value; set({ weaponMasteries: next.filter(Boolean) }); }} className={select}>
                  <option value="">Choose a weapon…</option>
                  {masteryOptions.filter((w) => w.id === masteries[i] || !masteries.includes(w.id)).map((w) => <option key={w.id} value={w.id}>{w.name} ({w.mastery})</option>)}
                </select>
              ))}
            </div>
          </div>
        )}
        {fl.languages > 0 && (
          <label className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">Thieves&apos; Cant: one more language</span>
            <select value={value.languages?.[0] ?? ""} onChange={(e) => set({ languages: e.target.value ? [e.target.value] : [] })} className={select}>
              <option value="">Choose…</option>
              {[...STANDARD_LANGUAGES, ...RARE_LANGUAGES].filter((l) => !known.has(l)).map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </label>
        )}
        {!fl.skill && !fl.instrument && !fl.level1Choices.length && !fl.expertise && !fl.weaponMastery && !fl.languages && (
          <p className="text-muted">No extra picks: your new class&apos;s level 1 features are listed above.</p>
        )}
      </div>
    </Section>
  );
}

/** Every spell of a level, on any class list (the Book of Shadows draws from all of them). */
const spellsAll = (level: number) => [...new Map((["Bard", "Cleric", "Druid", "Paladin", "Ranger", "Sorcerer", "Warlock", "Wizard"] as const).flatMap((l) => spellsFor(l, level)).map((sp) => [sp.id, sp])).values()];

function SkilledPicker({ eff, value, onChange }: { eff: EffectiveInput; value: LevelFeatPick; onChange: (f: LevelFeatPick) => void }) {
  const prof = proficientSkills(eff);
  const skills = value.skills ?? [];
  const tools = value.tools ?? [];
  const full = skills.length + tools.length >= 3;
  const toggle = <T extends string>(arr: T[], x: T) => (arr.includes(x) ? arr.filter((y) => y !== x) : full ? arr : [...arr, x]);
  return (
    <div className="mt-3 flex flex-col gap-2 text-sm">
      <span className="text-xs text-muted">Choose 3 skills or tools ({skills.length + tools.length}/3).</span>
      <div className="flex flex-wrap gap-1.5">
        {SKILLS.filter((s) => !prof.has(s)).map((s) => (
          <Toggle key={s} on={skills.includes(s)} onClick={() => onChange({ ...value, skills: toggle(skills, s) })}>{SKILL_INFO[s].name}</Toggle>
        ))}
      </div>
      <select aria-label="Add a tool" value="" onChange={(e) => e.target.value && onChange({ ...value, tools: toggle(tools, e.target.value) })} className={`${select} w-fit`}>
        <option value="">Add a tool…</option>
        {TOOLS.filter((t) => !allTools(eff).includes(t) && !tools.includes(t)).map((t) => <option key={t} value={t}>{t}</option>)}
      </select>
      {tools.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tools.map((t) => <Toggle key={t} on onClick={() => onChange({ ...value, tools: tools.filter((x) => x !== t) })}>{t} ✕</Toggle>)}
        </div>
      )}
    </div>
  );
}

function MagicInitiatePicker({ eff, value, onChange }: { eff: EffectiveInput; value: LevelFeatPick; onChange: (f: LevelFeatPick) => void }) {
  const lists = unusedMagicInitiateLists(eff) as ("Cleric" | "Druid" | "Wizard")[];
  const mi = value.magicInitiate ?? { list: lists[0], cantrips: [], ability: "int" as const };
  const setMi = (patch: Partial<typeof mi>) => onChange({ ...value, magicInitiate: { ...mi, ...patch } });
  if (!lists.length) return <p className="mt-2 text-sm text-danger">You&apos;ve used every Magic Initiate spell list.</p>;
  return (
    <div className="mt-3 flex flex-col gap-3 text-sm">
      <div className="flex flex-wrap gap-2">
        <select aria-label="Spell list" value={mi.list} onChange={(e) => setMi({ list: e.target.value as typeof mi.list, cantrips: [], spell: undefined })} className={select}>
          {lists.map((l) => <option key={l} value={l}>{l} spells</option>)}
        </select>
        <select aria-label="Spellcasting ability" value={mi.ability} onChange={(e) => setMi({ ability: e.target.value as typeof mi.ability })} className={select}>
          {(["int", "wis", "cha"] as const).map((a) => <option key={a} value={a}>{ABILITY_NAMES[a]}</option>)}
        </select>
      </div>
      <div className="text-xs text-muted">Two cantrips</div>
      <SpellPicker spells={spellsFor(mi.list, 0)} value={mi.cantrips} count={2} onChange={(cantrips) => setMi({ cantrips })} />
      <div className="text-xs text-muted">One level 1 spell (cast once per Long Rest without a slot)</div>
      <SpellPicker spells={spellsFor(mi.list, 1)} value={mi.spell ? [mi.spell] : []} count={1} onChange={([spell]) => setMi({ spell })} />
    </div>
  );
}

/** A spell picker with a search box and a level filter, for long lists. */
function Section({ title, note, count, children }: { title: string; note?: string; count?: [number, number]; children: React.ReactNode }) {
  const done = count && count[0] === count[1];
  return (
    <section className={box}>
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-accent">{title}</h2>
        {count && <span className={`text-sm font-semibold ${done ? "text-success" : "text-muted"}`}>{count[0]} of {count[1]}</span>}
      </div>
      {note && <p className="-mt-2 mb-3 text-xs text-muted">{note}</p>}
      {children}
    </section>
  );
}

function Toggle({ on, disabled, onClick, children }: { on: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-sm transition-colors disabled:opacity-40 ${on ? "border-accent bg-accent/15 text-foreground" : "border-border text-muted hover:text-foreground"}`}
    >
      {children}
    </button>
  );
}

function Gain({ label, from, to }: { label: string; from: React.ReactNode; to?: React.ReactNode }) {
  return (
    <span className="rounded-lg bg-black/25 px-3 py-1.5 ring-1 ring-white/5">
      <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</span>{" "}
      <span className="font-semibold">{from}</span>
      {to !== undefined && String(to) !== String(from) && <span className="text-success"> → {to}</span>}
    </span>
  );
}

function UndoButton({ level, onClick, pending }: { level: number; onClick: () => void; pending: boolean }) {
  return (
    <button type="button" disabled={pending} onClick={onClick} className="mt-2 rounded-lg px-3 py-2 text-sm text-muted hover:text-danger sm:mt-0">
      Undo level {level}
    </button>
  );
}
