// Movement, damage defenses and hazards from the SRD 5.2 Rules Glossary (CC-BY-4.0): Resistance,
// Falling, Burning, Suffocation, Dehydration, Malnutrition, jumping, climbing and special speeds.
// Full wording: docs/srd/08-rules-glossary.md. Pure functions: dice are rolled by the caller.

import { SKILL_INFO } from "../rules/abilities";
import type { Skill } from "../rules/types";
import { setExhaustion, takeDamage, type PlayEffects, type PlayState } from "./play";
import { sumParts, type DerivedStats } from "./rules";

export const DAMAGE_TYPES = [
  "Acid", "Bludgeoning", "Cold", "Fire", "Force", "Lightning", "Necrotic", "Piercing", "Poison", "Psychic", "Radiant", "Slashing", "Thunder",
] as const;

export type DamageDefense = "resistance" | "vulnerability" | "immunity";

/** Resistance halves (round down), then Vulnerability doubles; each counts once. Immunity takes nothing. */
export function adjustDamage(amount: number, defenses: DamageDefense[]): number {
  if (defenses.includes("immunity")) return 0;
  const halved = defenses.includes("resistance") ? Math.floor(amount / 2) : amount;
  return defenses.includes("vulnerability") ? halved * 2 : halved;
}

/**
 * Always-on defenses against a damage type, read from the sheet's Defenses list. Ones that depend on
 * something ("While raging", "while in Starry Form") are left for the player to pick.
 */
export function defenseAgainst(defenses: string[], type: string): DamageDefense[] {
  if (!type) return [];
  const out = new Set<DamageDefense>();
  for (const line of defenses) {
    if (/\bwhile\b|^In /i.test(line)) continue;
    for (const m of line.matchAll(/(Resistance|Immunity)(?::| to) ((?:[A-Z][a-z]+)(?:(?:, | and )[A-Z][a-z]+)*)/g)) {
      if (m[2].split(/, | and /).includes(type)) out.add(m[1] === "Immunity" ? "immunity" : "resistance");
    }
  }
  return [...out];
}

/** Advantage or Disadvantage on a skill from conditions, armor and the travel pace. One of each cancels out. */
export function skillMode(skill: Skill, s: Pick<DerivedStats, "armorPenalty">, fx: Pick<PlayEffects, "abilityChecks" | "skillModes">): "advantage" | "disadvantage" | undefined {
  const { ability } = SKILL_INFO[skill];
  const adv = fx.skillModes[skill] === "advantage";
  const dis =
    fx.skillModes[skill] === "disadvantage" ||
    !!fx.abilityChecks ||
    (s.armorPenalty.untrained && (ability === "str" || ability === "dex")) ||
    (skill === "stealth" && s.armorPenalty.stealth);
  return adv === dis ? undefined : adv ? "advantage" : "disadvantage";
}

// ---------- Movement ----------

export interface Movement {
  /** Long Jump and High Jump in feet, with a 10 ft running start and standing. */
  longJump: { running: number; standing: number; ability: "Strength" | "Dexterity" };
  highJump: { running: number; standing: number };
  /** Movement spent to stand up from Prone. */
  standUp: number;
  /** How far climbing, swimming or crawling gets you on one move, normally and in Difficult Terrain. */
  slow: number;
  slowDifficult: number;
  difficult: number;
  dash: number;
}

export function movementOf(s: Pick<DerivedStats, "scores" | "modifiers" | "speed" | "movement">): Movement {
  // Thief Second-Story Work: jump with Dexterity instead of Strength.
  const dex = s.movement.some((m) => m.includes("Second-Story Work")) && s.scores.dex > s.scores.str;
  const long = dex ? s.scores.dex : s.scores.str;
  const high = Math.max(0, 3 + (dex ? s.modifiers.dex : s.modifiers.str));
  return {
    longJump: { running: long, standing: Math.floor(long / 2), ability: dex ? "Dexterity" : "Strength" },
    highJump: { running: high, standing: Math.floor(high / 2) },
    // Athlete: standing up costs only 5 ft.
    standUp: s.movement.some((m) => m.includes("Stand up from Prone for 5 ft")) ? Math.min(5, s.speed) : Math.floor(s.speed / 2),
    slow: Math.floor(s.speed / 2),
    slowDifficult: Math.floor(s.speed / 3),
    difficult: Math.floor(s.speed / 2),
    dash: s.speed * 2,
  };
}

/** A special speed with its number: "Climb Speed equal to your Speed (Roving)" → "Climb Speed 30 ft (Roving)". It changes by as much as Speed does. */
export function specialSpeed(text: string, s: Pick<DerivedStats, "speed" | "breakdown">): string {
  if (text.includes("Speed equal to your Speed")) return text.replace("Speed equal to your Speed", `Speed ${s.speed} ft`);
  const change = sumParts(s.breakdown.speed.filter((p) => p.label === "Conditions and Exhaustion"));
  return text.replace(/^((?:Fly|Climb|Swim|Burrow) Speed) (\d+) ft/, (_, name: string, ft: string) => `${name} ${Math.max(0, Number(ft) + change)} ft`);
}

// ---------- Hazards ----------

/** Falling: 1d6 per 10 feet, up to 20d6. */
export const fallDice = (feet: number) => Math.min(20, Math.max(0, Math.floor(feet / 10)));

/** Land from a fall: take the damage, and be Prone unless there was none. */
export function land(p: PlayState, damage: number, maxHp: number): PlayState {
  if (damage <= 0 || p.dead) return p;
  const hurt = takeDamage(p, damage, maxHp);
  return hurt.conditions.includes("prone") ? hurt : { ...hurt, conditions: [...hurt.conditions, "prone"] };
}

/** Put the fire out by dropping Prone and rolling (an action); being doused doesn't need that. */
export function extinguish(p: PlayState, byRolling: boolean): PlayState {
  const out = { ...p, burning: undefined };
  return byRolling && !p.conditions.includes("prone") ? { ...out, conditions: [...p.conditions, "prone"] } : out;
}

/** Minutes a breath lasts: 1 + Constitution modifier, at least 30 seconds. */
export const breathMinutes = (conMod: number) => Math.max(0.5, 1 + conMod);

/** Out of breath at the end of a turn: 1 Exhaustion level. */
export function suffocate(p: PlayState): PlayState {
  if (p.dead) return p;
  return { ...setExhaustion(p, p.exhaustion + 1), suffocation: Math.min(6, (p.suffocation ?? 0) + 1) };
}

/** Breathing again removes every level gained from suffocating. */
export const breathe = (p: PlayState): PlayState => ({ ...p, exhaustion: Math.max(0, p.exhaustion - (p.suffocation ?? 0)), suffocation: undefined });

export type Eaten = "full" | "half" | "little" | "none";
export type Drunk = "full" | "half" | "little";

/**
 * The end of a day without enough food or water. Small and Medium characters need 1 pound of food and
 * 1 gallon of water. `saved` is the DC 10 Constitution save for eating less than half; `immune` is a
 * level 10 Monk (Self-Restoration), who gains no Exhaustion from hunger or thirst.
 */
export function endOfDay(p: PlayState, day: { food: Eaten; water: Drunk; saved?: boolean; immune?: boolean }): PlayState {
  if (p.dead) return p;
  const foodless = day.food === "none" ? (p.foodless ?? 0) + 1 : 0;
  const hungry = !day.immune && ((day.food === "little" && !day.saved) || foodless >= 5) ? 1 : 0;
  const thirsty = !day.immune && day.water === "little" ? 1 : 0;
  const hunger = (day.food === "full" ? 0 : (p.hunger ?? 0)) + hungry;
  const thirst = (day.water === "full" ? 0 : (p.thirst ?? 0)) + thirsty;
  return {
    ...setExhaustion(p, p.exhaustion + hungry + thirsty),
    hunger: Math.min(6, hunger) || undefined,
    thirst: Math.min(6, thirst) || undefined,
    foodless: foodless || undefined,
  };
}

/** Initiative without rolling: 10 + the modifier, 5 more with Advantage and 5 less with Disadvantage. */
export const passiveScore = (mod: number, mode?: "advantage" | "disadvantage") => 10 + mod + (mode === "advantage" ? 5 : mode === "disadvantage" ? -5 : 0);
