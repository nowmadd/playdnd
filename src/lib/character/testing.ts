// Helpers for tests: a valid level 1 hero of any class, and an automatic player that picks valid
// choices level by level (checked the way the server checks them).

import { expect } from "vitest";
import { SKILLS, WEAPONS, getSpell, spellsFor } from "../rules";
import { classView, effectiveInput, levelOf, type EffectiveInput, type LevelUp, type NewClassPicks } from "./advancement";
import { bonusCantripFor, checkLevelUp, choicesAt, currentPicks, currentScores, heldPicks, levelUpPlan, optionsFor, savantPicks, withDefaults } from "./levelUp";
import { alwaysPrepared, castingFor } from "./prepare";
import { allTools, knownLanguages, proficientSkills } from "./rules";
import type { CharacterInput } from "./schema";

/** A valid level 1 Dwarf (Soldier) of any class; class-specific picks come from `extra`. */
export function hero(classId: string, extra: Partial<CharacterInput>): CharacterInput {
  return {
    name: "Test",
    classId,
    backgroundId: "soldier",
    speciesId: "dwarf",
    size: "Medium",
    scoreMethod: "standard",
    baseScores: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
    backgroundBonus: { mode: "2-1", plus2: "str", plus1: "con" },
    classSkills: [],
    speciesSkills: [],
    featSkills: [],
    toolChoices: { background: ["Dice Set"] },
    languages: ["Dwarvish", "Giant"],
    equipment: { classKit: 0, background: "items" },
    ...extra,
  };
}

const primary: Record<string, keyof CharacterInput["baseScores"]> = {
  barbarian: "str", bard: "cha", cleric: "wis", druid: "wis", fighter: "str", monk: "dex",
  paladin: "str", ranger: "dex", rogue: "dex", sorcerer: "cha", warlock: "cha", wizard: "int",
};

/** Pick a valid set of choices for the next level, the way a player might: first eligible option each time. */
/** Options the helper picks first when offered (to test a particular branch). */
export const prefer: Record<string, string[]> = {};

export function autoChoice(build: CharacterInput, levels: LevelUp[], subclass: string, classId = build.classId, newClass?: NewClassPicks): LevelUp {
  const all = effectiveInput(build, levels);
  const eff = classView(all, classId);
  const plan = levelUpPlan(all, subclass, classId, newClass)!;
  const casting = castingFor(plan.castingKey);
  const list = casting?.list;
  const known = new Set(eff.spells?.cantrips ?? []);
  const book = new Set(eff.spells?.spellbook ?? []);
  const prepared = new Set(eff.spells?.prepared ?? []);
  const sub = plan.subclass ? subclass : levels.find((l) => l.subclass && l.classId === classId)?.subclass;
  const choice: LevelUp = { classId, ...(newClass ? { newClass } : {}) };
  if (plan.subclass) choice.subclass = subclass;

  if (plan.cantrips && list) choice.cantrips = spellsFor(list, 0).filter((s) => !known.has(s.id)).slice(0, plan.cantrips).map((s) => s.id);
  const fromList = (max: number, test: (id: string) => boolean, n: number) => {
    const out: string[] = [];
    for (let l = max; l >= 1 && out.length < n; l--) for (const s of list ? spellsFor(list, l) : []) if (out.length < n && test(s.id) && !out.includes(s.id)) out.push(s.id);
    return out;
  };
  if (plan.spellbook) choice.spellbook = fromList(plan.maxSpellLevel, (id) => !book.has(id), plan.spellbook);
  const savant = savantPicks(sub, plan);
  if (savant) {
    choice.freeSpells = fromList(savant.maxLevel, (id) => getSpell(id)?.school === savant.school && !book.has(id) && !(choice.spellbook ?? []).includes(id), savant.count);
  }
  if (plan.prepared) {
    const always = new Set(alwaysPrepared(eff, plan.level));
    const pool = casting?.spellbook ? new Set([...book, ...(choice.spellbook ?? []), ...(choice.freeSpells ?? [])]) : null;
    choice.prepared = fromList(plan.maxSpellLevel, (id) => !prepared.has(id) && !always.has(id) && (!pool || pool.has(id)), plan.prepared);
  }

  // Generic class choices
  const prof = proficientSkills(eff);
  const expert = new Set(eff.expertise ?? []);
  const due = () => choicesAt(classId, plan.level, sub, heldPicks(eff, choice.picks)).filter(({ def }) => !choice.picks?.[def.id]);
  for (let pass = due(); pass.length; pass = due()) for (const { def, count } of pass) {
    let picks: string[] = [];
    if (def.kind === "skill") picks = (def.skills ?? [...SKILLS]).filter((s) => !prof.has(s)).slice(0, count);
    if (def.kind === "expertise") picks = [...(def.skills ?? [...prof])].filter((s) => prof.has(s) && !expert.has(s)).slice(0, count);
    if (def.kind === "language") picks = (def.languages ?? []).filter((l) => !knownLanguages(eff).includes(l)).slice(0, count);
    if (def.kind === "tool") picks = (def.tools ?? []).filter((t) => !allTools(eff).includes(t)).slice(0, count);
    if (def.kind === "weaponMastery") picks = WEAPONS.filter((w) => !(eff.weaponMasteries ?? []).includes(w.id) && (!def.meleeOnly || w.kind === "Melee")).slice(0, count).map((w) => w.id);
    if (def.kind === "option" || def.kind === "spell") {
      let have = currentPicks(eff, def);
      for (let i = 0; i < count; i++) {
        const opts = optionsFor(def, plan.level, have, classId, [...known, ...(choice.cantrips ?? [])], sub).filter((o) => def.kind !== "spell" || !prepared.has(o.id));
        const next = opts.find((o) => prefer[def.id]?.includes(o.id)) ?? opts[0];
        if (next) { picks.push(next.id); have = [...have, next.id]; }
      }
    }
    picks.forEach((p) => def.kind === "expertise" && expert.add(p as never));
    if (def.kind === "skill") picks.forEach((p) => prof.add(p as never));
    choice.picks = { ...choice.picks, [def.id]: picks };
  }

  if (plan.feat) {
    const s = currentScores(eff);
    const a = primary[classId];
    if (plan.feat === "boon") choice.feat = { id: "boon-of-fate", asi: { [a]: 1 } };
    else choice.feat = { id: "ability-score-improvement", asi: s[a] <= 18 ? { [a]: 2 } : s[a] === 19 ? { [a]: 1, con: 1 } : { con: 2 } };
    if (plan.feat === "asi" && s.con >= 19 && s[a] >= 20) {
      const [x, y] = (Object.keys(s) as (keyof typeof s)[]).sort((p, q) => s[p] - s[q]);
      choice.feat = { id: "ability-score-improvement", asi: { [x]: 1, [y]: 1 } };
    }
  }
  const bookAll = [...book, ...(choice.spellbook ?? []), ...(choice.freeSpells ?? [])];
  if (plan.spellMastery) choice.spellMastery = [1, 2].map((l) => bookAll.find((id) => getSpell(id)?.level === l && getSpell(id)?.castingTime === "Action")!);
  if (plan.signatureSpells) choice.signatureSpells = bookAll.filter((id) => getSpell(id)?.level === 3).slice(0, 2);
  const bonus = bonusCantripFor(eff, sub, plan.level);
  if (bonus?.known && list) choice.bonusCantrip = spellsFor(list, 0).find((s) => !known.has(s.id) && !(choice.cantrips ?? []).includes(s.id))?.id;
  return withDefaults(all, choice);
}

/** Level `build` to `target`, checking every level the way the server does. */
export function levelTo(build: CharacterInput, target: number, subclass: string): { levels: LevelUp[]; eff: EffectiveInput } {
  const levels: LevelUp[] = [];
  while (levelOf(levels) < target) {
    const choice = autoChoice(build, levels, subclass);
    expect(checkLevelUp(effectiveInput(build, levels), choice), `${build.classId} (${subclass}) level ${levelOf(levels) + 1}`).toEqual([]);
    levels.push(choice);
  }
  return { levels, eff: effectiveInput(build, levels) };
}

