// Combat at the table: Initiative order, attack rolls, saving throws and damage, from SRD 5.2
// "Playing the Game" (Combat) and the Rules Glossary. Pure: dice come from the Rng passed in.
import { z } from "zod";
import { CONDITIONS, type ConditionEffects } from "../rules/conditions";
import type { Ability } from "../rules/types";
import { adjustDamage, type DamageDefense } from "../character/hazards";
import { rollExpression, type RollResult, type Rng } from "./dice";
import { SIZE_SQUARES, type MapToken } from "./map";
export { healthOf, type Health } from "./map";

// ---- Modes ----------------------------------------------------------------------------------

/**
 * How much the app does in a fight (the DM picks; it can change mid-fight):
 * - manual: the app keeps the order and the HP; people roll and type the numbers.
 * - confirm: the app rolls attacks, saves and damage; the DM applies each result (or changes it).
 * - auto: the same, applied at once.
 */
export const COMBAT_MODES = ["free", "manual", "confirm", "auto"] as const;
export type CombatMode = (typeof COMBAT_MODES)[number];
/** The app rolls attacks, saves and damage only in these; in the others people roll. */
export const appRolls = (mode: CombatMode) => mode === "confirm" || mode === "auto";
export const MODE_LABELS: Record<CombatMode, { name: string; detail: string }> = {
  free: { name: "Map and turns only", detail: "The app keeps the map, Initiative and turn order, nothing else. Use your own sheets and dice; no rules are checked and nothing is rolled for you." },
  manual: { name: "By hand", detail: "The app keeps the turn order and HP. Roll in chat or with real dice and type the results." },
  confirm: { name: "App rolls, DM confirms", detail: "Attacks, saves and damage are rolled for you. Nothing changes until the DM taps Apply." },
  auto: { name: "Automatic", detail: "Attacks, saves and damage are rolled and applied at once. The DM can still fix HP by hand." },
};

// ---- Initiative -----------------------------------------------------------------------------

export interface CombatEntry {
  tokenId: string;
  /** Rolled (or typed) Initiative; null until it's known. */
  initiative: number | null;
  initMod: number;
  /** Dexterity score: breaks ties between creatures the DM hasn't ordered by hand. */
  dex: number;
  /** Reaction spent since the start of its last turn. */
  reaction?: boolean;
  surprised?: boolean;
  /** Identical monsters share one roll ("goblin"). */
  group?: string;
}

/**
 * Highest first. Ties keep the order they were placed in (the DM settles them with the up/down
 * buttons), then the higher Dexterity. Creatures without Initiative yet go last.
 */
export function sortOrder(entries: CombatEntry[]): CombatEntry[] {
  return entries
    .map((e, i) => ({ e, i }))
    .sort((a, b) => {
      const ai = a.e.initiative ?? -Infinity;
      const bi = b.e.initiative ?? -Infinity;
      return bi - ai || b.e.dex - a.e.dex || a.i - b.i;
    })
    .map((x) => x.e);
}

/** Initiative for each entry: one roll per group of identical monsters. Surprise gives Disadvantage. */
export function rollInitiatives(entries: CombatEntry[], rng: Rng, only?: Set<string>, advantage: Record<string, boolean> = {}): { entries: CombatEntry[]; rolls: { tokenId: string; roll: RollResult }[] } {
  const byGroup = new Map<string, number>();
  const rolls: { tokenId: string; roll: RollResult }[] = [];
  const out = entries.map((e) => {
    if (only && !only.has(e.tokenId)) return e;
    const key = e.group ? `${e.group}|${e.surprised ? "s" : ""}` : undefined;
    if (key && byGroup.has(key)) return { ...e, initiative: byGroup.get(key)! };
    const adv = advantage[e.tokenId] && !e.surprised ? " adv" : e.surprised && !advantage[e.tokenId] ? " dis" : "";
    const r = rollExpression(`1d20${fmt(e.initMod)}${adv}`, rng) as RollResult;
    rolls.push({ tokenId: e.tokenId, roll: r });
    if (key) byGroup.set(key, r.total);
    return { ...e, initiative: r.total };
  });
  return { entries: out, rolls };
}

/** The next turn: skips creatures that are out of the fight. Returns the new index and round. */
export function advanceTurn(order: CombatEntry[], turn: number, round: number, out: (tokenId: string) => boolean, step: 1 | -1 = 1): { turn: number; round: number } {
  if (!order.length) return { turn: 0, round };
  let t = turn;
  let r = round;
  for (let i = 0; i < order.length; i++) {
    t += step;
    if (t >= order.length) {
      t = 0;
      r += 1;
    } else if (t < 0) {
      t = order.length - 1;
      r = Math.max(1, r - 1);
    }
    if (!out(order[t].tokenId)) return { turn: t, round: r };
  }
  return { turn: t, round: r };
}

// ---- Distance and range ---------------------------------------------------------------------

/** Feet between two tokens' spaces (nearest squares). Adjacent is 5 ft. */
export function tokenDistance(a: Pick<MapToken, "x" | "y" | "size">, b: Pick<MapToken, "x" | "y" | "size">): number {
  const na = SIZE_SQUARES[a.size];
  const nb = SIZE_SQUARES[b.size];
  const gapX = Math.max(0, b.x - (a.x + na - 1), a.x - (b.x + nb - 1));
  const gapY = Math.max(0, b.y - (a.y + na - 1), a.y - (b.y + nb - 1));
  return Math.max(5, Math.max(gapX, gapY) * 5);
}

export interface Reach {
  /** Melee reach in feet. */
  reach?: number;
  /** Ranged: normal and long range. */
  range?: [number, number];
}

/** Reach and range from a sheet's range text: "5 ft", "Reach 10 ft", "80/320 ft", "5 ft or thrown 20/60 ft", "120 ft". */
export function parseRange(text: string | undefined, ranged: boolean): Reach {
  if (!text) return { reach: 5 };
  const out: Reach = {};
  // A melee reach is written first ("5 ft", "Reach 10 ft", "5 ft or thrown 20/60 ft").
  const reach = /^(?:Reach )?(\d+) ft(?!\S)/i.exec(text);
  const pair = /(\d+)\/(\d+) ft/.exec(text);
  if (pair) out.range = [Number(pair[1]), Number(pair[2])];
  if (reach && !ranged) out.reach = Number(reach[1]);
  if (!pair && ranged) {
    const single = /(\d+) ft/.exec(text);
    if (single) out.range = [Number(single[1]), Number(single[1])];
  }
  if (!out.reach && !out.range) out.reach = 5;
  return out;
}

export type AttackKind = "melee" | "ranged";

/** How an attack works at this distance, or why it can't reach. */
export function attackAtDistance(r: Reach, feet: number): { kind: AttackKind; long?: boolean } | { error: string } {
  if (r.reach !== undefined && feet <= r.reach) return { kind: "melee" };
  if (r.range) {
    if (feet <= r.range[0]) return { kind: "ranged" };
    if (feet <= r.range[1]) return { kind: "ranged", long: true };
    return { error: `Out of range: the target is ${feet} ft away (range ${r.range[0]}/${r.range[1]} ft).` };
  }
  return { error: `Out of reach: the target is ${feet} ft away (reach ${r.reach ?? 5} ft).` };
}

// ---- Advantage and Disadvantage -------------------------------------------------------------

export type RollMode = "advantage" | "disadvantage" | undefined;

/** Condition ids with the ones they include (Paralyzed includes Incapacitated). */
export function expandConditions(ids: readonly string[]): string[] {
  const seen: string[] = [];
  const visit = (id: string) => {
    if (seen.includes(id)) return;
    seen.push(id);
    CONDITIONS.find((k) => k.id === id)?.effects.includes?.forEach(visit);
  };
  ids.forEach(visit);
  return seen;
}

/** Every effect of a set of conditions, included conditions too. */
export const conditionEffects = (ids: readonly string[]): ConditionEffects[] =>
  expandConditions(ids).flatMap((id) => {
    const c = CONDITIONS.find((k) => k.id === id);
    return c ? [c.effects] : [];
  });

const condName = (id: string) => CONDITIONS.find((c) => c.id === id)?.name ?? id;

/** Conditions that stop a creature from acting (and from threatening ranged attackers). */
export const incapacitated = (conditions: readonly string[]) => conditionEffects(conditions).some((e) => e.noActions);

export interface AttackSituation {
  attacker: readonly string[];
  target: readonly string[];
  kind: AttackKind;
  feet: number;
  long?: boolean;
  /** A ranged attacker within 5 ft of an enemy that can act. */
  enemyAdjacent?: boolean;
  /** Advantage or Disadvantage someone chose (a spell, cover from sight, the DM's call). */
  extra?: { advantage?: string; disadvantage?: string };
}

/** Advantage and Disadvantage from conditions, range and choices: any of each cancel out. */
export function attackMode(s: AttackSituation): { mode: RollMode; reasons: string[]; autoCrit: boolean } {
  const adv: string[] = [];
  const dis: string[] = [];
  for (const id of expandConditions(s.attacker)) {
    const e = CONDITIONS.find((c) => c.id === id)?.effects;
    if (e?.ownAttacks === "advantage") adv.push(`you're ${condName(id)}`);
    if (e?.ownAttacks === "disadvantage") dis.push(`you're ${condName(id)}`);
  }
  let autoCrit = false;
  for (const id of expandConditions(s.target)) {
    const e = CONDITIONS.find((c) => c.id === id)?.effects;
    if (!e) continue;
    if (e.attacksAgainst === "advantage") adv.push(`target is ${condName(id)}`);
    if (e.attacksAgainst === "disadvantage") dis.push(`target is ${condName(id)}`);
    if (e.attacksAgainst === "advantage within 5 ft, else disadvantage") (s.feet <= 5 ? adv : dis).push(`target is ${condName(id)}${s.feet <= 5 ? " within 5 ft" : " and farther than 5 ft"}`);
  }
  // Paralyzed and Unconscious (directly or through what they include): hits from within 5 ft are critical.
  if (s.feet <= 5 && conditionEffects(s.target).some((e) => e.autoCritWithin5ft)) autoCrit = true;
  if (s.kind === "ranged" && s.long) dis.push("long range");
  if (s.kind === "ranged" && s.enemyAdjacent) dis.push("an enemy is within 5 ft");
  if (s.extra?.advantage) adv.push(s.extra.advantage);
  if (s.extra?.disadvantage) dis.push(s.extra.disadvantage);
  const mode: RollMode = adv.length && !dis.length ? "advantage" : dis.length && !adv.length ? "disadvantage" : undefined;
  const reasons = [...adv.map((r) => `Advantage: ${r}`), ...dis.map((r) => `Disadvantage: ${r}`)];
  if (adv.length && dis.length) reasons.push("They cancel out: a normal roll.");
  return { mode, reasons, autoCrit };
}

// ---- Damage ---------------------------------------------------------------------------------

export interface DamagePart {
  dice: string;
  type: string;
}

/** Damage parts from a sheet's damage text: "1d8+3 Slashing", "4 Bludgeoning", "2d6+3 Slashing plus 1d8 Radiant". */
export function parseDamage(text: string): DamagePart[] {
  const parts: DamagePart[] = [];
  for (const m of text.matchAll(/(\d+(?:d\d+)?(?:\s*[+−-]\s*\d+)?)\s+([A-Z][a-z]+)/g)) parts.push({ dice: m[1].replace(/[\s−]/g, (c) => (c === "−" ? "-" : "")), type: m[2] });
  return parts;
}

/** A Critical Hit rolls the attack's damage dice twice: "2d6+3" becomes "4d6+3". */
export const critDice = (dice: string) => dice.replace(/(\d*)d(\d+)/g, (_, n, s) => `${(Number(n || 1) * 2)}d${s}`);

export interface RolledDamage {
  type: string;
  roll: RollResult;
  amount: number;
}

export function rollDamage(parts: DamagePart[], rng: Rng, crit = false): RolledDamage[] {
  return parts.map((p) => {
    const r = rollExpression(crit ? critDice(p.dice) : p.dice, rng) as RollResult;
    return { type: p.type, roll: r, amount: Math.max(0, r.total) };
  });
}

/** Damage defenses written in a stat block: "Cold, Fire" or "Poison; Poisoned" (conditions after the semicolon). */
export function damageTypesIn(text: string | undefined): string[] {
  if (!text) return [];
  return text
    .split(";")[0]
    .split(/,\s*|\s+and\s+/)
    .map((s) => s.trim())
    .filter((s) => /^[A-Z][a-z]+$/.test(s));
}

export interface Defenses {
  /** Defenses per damage type. */
  against: (type: string) => DamageDefense[];
  /** Damage cut from attacks before Resistance (Heavy Armor Master). */
  reduction?: { amount: number; types: string[] };
}

export function monsterDefenses(m: { resistances?: string; immunities?: string; vulnerabilities?: string }, resistAll = false): Defenses {
  const res = damageTypesIn(m.resistances);
  const imm = damageTypesIn(m.immunities);
  const vul = damageTypesIn(m.vulnerabilities);
  return {
    against: (type) => {
      const out: DamageDefense[] = [];
      if (imm.includes(type)) out.push("immunity");
      if (resistAll || res.includes(type)) out.push("resistance");
      if (vul.includes(type)) out.push("vulnerability");
      return out;
    },
  };
}

/** Total damage taken after reduction, Resistance, Vulnerability and Immunity, per type then summed. */
export function damageTaken(rolled: { type: string; amount: number }[], d: Defenses, fromAttack: boolean, half = false): { total: number; lines: string[] } {
  let total = 0;
  const lines: string[] = [];
  for (const r of rolled) {
    let amount = half ? Math.floor(r.amount / 2) : r.amount;
    if (fromAttack && d.reduction?.types.includes(r.type)) amount = Math.max(0, amount - d.reduction.amount);
    const defs = d.against(r.type);
    const after = adjustDamage(amount, defs);
    total += after;
    lines.push(`${after} ${r.type}${defs.length ? ` (${defs.join(", ")})` : ""}`);
  }
  return { total, lines };
}

// ---- Attack rolls ---------------------------------------------------------------------------

export interface AttackResult {
  roll: RollResult;
  total: number;
  hit: boolean;
  crit: boolean;
  natural: number;
  damage: RolledDamage[];
  /** Extra damage parts that only apply in some cases, listed for the DM. */
  notes: string[];
}

/**
 * One attack roll: a natural 20 always hits and is a Critical Hit (so is `critFrom` or higher for
 * Improved Critical); a natural 1 always misses. Cover adds to the target's AC.
 */
export function resolveAttack(o: {
  bonus: number;
  ac: number;
  cover?: 0 | 2 | 5;
  mode: RollMode;
  autoCrit?: boolean;
  critFrom?: number;
  damage: DamagePart[];
  /** Extra damage "if the attack roll had Advantage" and similar. */
  conditional?: (DamagePart & { when: string })[];
  rng: Rng;
}): AttackResult {
  const roll = rollExpression(`1d20${fmt(o.bonus)}${o.mode === "advantage" ? " adv" : o.mode === "disadvantage" ? " dis" : ""}`, o.rng) as RollResult;
  const d20 = roll.terms[0];
  const natural = d20.rolls[d20.kept.indexOf(true)];
  const total = roll.total;
  const hit = natural === 20 || (natural !== 1 && total >= o.ac + (o.cover ?? 0));
  const crit = hit && (natural >= (o.critFrom ?? 20) || !!o.autoCrit);
  const parts = [...o.damage];
  const notes: string[] = [];
  for (const c of o.conditional ?? []) {
    if (/Advantage/.test(c.when) && o.mode === "advantage") parts.push(c);
    else notes.push(`+${c.dice} ${c.type} ${c.when}`);
  }
  return { roll, total, hit, crit, natural, damage: hit ? rollDamage(parts, o.rng, crit) : [], notes };
}

// ---- Saving throws --------------------------------------------------------------------------

export const ABILITY_NAMES: Record<Ability, string> = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };

/** A saving throw's mode and automatic failure from conditions (Paralyzed fails Strength and Dexterity saves). */
export function saveSituation(ability: Ability, conditions: readonly string[], advantage?: boolean): { mode: RollMode; autoFail: boolean; reasons: string[] } {
  const fx = conditionEffects(conditions);
  const reasons: string[] = [];
  const autoFail = (ability === "str" || ability === "dex") && fx.some((e) => e.autoFailStrDexSaves);
  if (autoFail) reasons.push("fails Strength and Dexterity saves automatically");
  const dis = ability === "dex" && fx.some((e) => e.dexSaves === "disadvantage");
  if (dis) reasons.push("Disadvantage on Dexterity saves");
  if (advantage) reasons.push("Advantage");
  return { mode: advantage && !dis ? "advantage" : dis && !advantage ? "disadvantage" : undefined, autoFail, reasons };
}

export interface SaveTarget {
  tokenId: string;
  name: string;
  mod: number;
  conditions: readonly string[];
  advantage?: boolean;
  defenses: Defenses;
}

export interface SaveOutcome {
  tokenId: string;
  name: string;
  roll?: RollResult;
  success: boolean;
  damage: number;
  lines: string[];
  reasons: string[];
}

/** Everyone in the effect saves; the damage is rolled once for all of them (half on a success if `half`). */
export function resolveSave(o: { ability: Ability; dc: number; damage: DamagePart[]; half: boolean; targets: SaveTarget[]; rng: Rng; auto?: boolean }): { damage: RolledDamage[]; outcomes: SaveOutcome[] } {
  const damage = rollDamage(o.damage, o.rng);
  const outcomes = o.targets.map((t) => {
    // No save at all (Magic Missile, a smite): the damage lands.
    if (o.auto) {
      const taken = damageTaken(damage, t.defenses, false, false);
      return { tokenId: t.tokenId, name: t.name, roll: undefined, success: false, damage: taken.total, lines: taken.lines, reasons: [] };
    }
    const s = saveSituation(o.ability, t.conditions, t.advantage);
    let roll: RollResult | undefined;
    let success = false;
    if (!s.autoFail) {
      roll = rollExpression(`1d20${fmt(t.mod)}${s.mode === "advantage" ? " adv" : s.mode === "disadvantage" ? " dis" : ""}`, o.rng) as RollResult;
      success = roll.total >= o.dc;
    }
    const taken = success && !o.half ? { total: 0, lines: [] } : damageTaken(damage, t.defenses, false, success && o.half);
    return { tokenId: t.tokenId, name: t.name, roll, success, damage: taken.total, lines: taken.lines, reasons: s.reasons };
  });
  return { damage, outcomes };
}

export const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
export const abilityMod = (score: number) => Math.floor((score - 10) / 2);

// ---- Input checks for the server actions ----------------------------------------------------

export const damagePartSchema = z.object({ dice: z.string().regex(/^\d{1,3}(d\d{1,3})?([+-]\d{1,3})?$/, "Damage like 2d6+3."), type: z.string().regex(/^[A-Z][a-z]{2,14}$/) });
export const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"] as const;

/** A d20 Test for the table: Advantage or Disadvantage, and Halfling Luck (a 1 on a d20 is rerolled). */
export function d20Roll(mod: number, mode: RollMode, rng: Rng, rerollOnes = false): RollResult {
  const dice: Rng = rerollOnes
    ? (sides) => {
        const v = rng(sides);
        return sides === 20 && v === 1 ? rng(20) : v;
      }
    : rng;
  return rollExpression(`1d20${fmt(mod)}${mode === "advantage" ? " adv" : mode === "disadvantage" ? " dis" : ""}`, dice) as RollResult;
}

/** "(Recharge 5–6)" or "(Recharge 6)" in an action's name: the lowest d6 roll that recharges it. */
export function rechargeOn(name: string): number | undefined {
  const m = /\(Recharge (\d)(?:\s*[–-]\s*6)?\)/i.exec(name);
  return m ? Number(m[1]) : undefined;
}
