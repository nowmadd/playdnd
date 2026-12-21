// The 15 conditions, from the SRD 5.2 Rules Glossary (CC-BY-4.0), with machine-readable effects
// for a future combat tracker. Full wording: docs/srd/08-rules-glossary.md.
// This work includes material from the System Reference Document 5.2 ("SRD 5.2") by Wizards of the Coast LLC,
// available at https://www.dndbeyond.com/srd, licensed under CC-BY-4.0.

export type ConditionId =
  | "blinded" | "charmed" | "deafened" | "exhaustion" | "frightened" | "grappled" | "incapacitated" | "invisible"
  | "paralyzed" | "petrified" | "poisoned" | "prone" | "restrained" | "stunned" | "unconscious";

export interface ConditionEffects {
  /** Other conditions this one includes (Paralyzed includes Incapacitated). */
  includes?: ConditionId[];
  speedZero?: boolean;
  /** Can't take actions, Bonus Actions or Reactions; Concentration breaks. */
  noActions?: boolean;
  ownAttacks?: "advantage" | "disadvantage";
  attacksAgainst?: "advantage" | "disadvantage" | "advantage within 5 ft, else disadvantage";
  abilityChecks?: "disadvantage";
  autoFailStrDexSaves?: boolean;
  dexSaves?: "disadvantage";
  /** Hits from attackers within 5 feet are Critical Hits. */
  autoCritWithin5ft?: boolean;
  resistAllDamage?: boolean;
  initiative?: "advantage" | "disadvantage";
}

export interface Condition {
  id: ConditionId;
  name: string;
  summary: string;
  effects: ConditionEffects;
}

export const CONDITIONS: Condition[] = [
  {
    id: "blinded",
    name: "Blinded",
    summary: "You can't see and automatically fail ability checks that need sight. Attacks against you have Advantage; your attacks have Disadvantage.",
    effects: { ownAttacks: "disadvantage", attacksAgainst: "advantage" },
  },
  {
    id: "charmed",
    name: "Charmed",
    summary: "You can't attack the charmer or target it with damaging abilities or magic. The charmer has Advantage on social checks against you.",
    effects: {},
  },
  {
    id: "deafened",
    name: "Deafened",
    summary: "You can't hear and automatically fail ability checks that need hearing.",
    effects: {},
  },
  {
    id: "exhaustion",
    name: "Exhaustion",
    summary:
      "Cumulative levels (death at 6). Every D20 Test is reduced by 2 × your level, and Speed by 5 ft × your level. A Long Rest removes 1 level.",
    effects: {},
  },
  {
    id: "frightened",
    name: "Frightened",
    summary: "Disadvantage on ability checks and attack rolls while the source of fear is in sight. You can't willingly move closer to it.",
    effects: { ownAttacks: "disadvantage", abilityChecks: "disadvantage" },
  },
  {
    id: "grappled",
    name: "Grappled",
    summary:
      "Speed 0. Disadvantage on attacks against anyone but the grappler. The grappler can drag you, paying 1 extra foot per foot unless you're much smaller.",
    effects: { speedZero: true },
  },
  {
    id: "incapacitated",
    name: "Incapacitated",
    summary: "No actions, Bonus Actions or Reactions. Concentration breaks. You can't speak. Disadvantage on Initiative.",
    effects: { noActions: true, initiative: "disadvantage" },
  },
  {
    id: "invisible",
    name: "Invisible",
    summary:
      "Advantage on Initiative. Effects that need to see you don't work unless the creator can. Attacks against you have Disadvantage; yours have Advantage (not against creatures that can see you).",
    effects: { ownAttacks: "advantage", attacksAgainst: "disadvantage", initiative: "advantage" },
  },
  {
    id: "paralyzed",
    name: "Paralyzed",
    summary: "Incapacitated, Speed 0, auto-fail Str and Dex saves. Attacks against you have Advantage, and hits from within 5 ft are Critical Hits.",
    effects: { includes: ["incapacitated"], speedZero: true, autoFailStrDexSaves: true, attacksAgainst: "advantage", autoCritWithin5ft: true },
  },
  {
    id: "petrified",
    name: "Petrified",
    summary:
      "Turned to stone (weight ×10, no aging). Incapacitated, Speed 0, auto-fail Str and Dex saves, attacks against you have Advantage. Resistance to all damage; immune to Poisoned.",
    effects: { includes: ["incapacitated"], speedZero: true, autoFailStrDexSaves: true, attacksAgainst: "advantage", resistAllDamage: true },
  },
  {
    id: "poisoned",
    name: "Poisoned",
    summary: "Disadvantage on attack rolls and ability checks.",
    effects: { ownAttacks: "disadvantage", abilityChecks: "disadvantage" },
  },
  {
    id: "prone",
    name: "Prone",
    summary:
      "You can only crawl, or spend half your Speed to stand up. Disadvantage on your attacks. Attacks against you have Advantage within 5 ft, Disadvantage from farther away.",
    effects: { ownAttacks: "disadvantage", attacksAgainst: "advantage within 5 ft, else disadvantage" },
  },
  {
    id: "restrained",
    name: "Restrained",
    summary: "Speed 0. Attacks against you have Advantage; your attacks have Disadvantage. Disadvantage on Dex saves.",
    effects: { speedZero: true, ownAttacks: "disadvantage", attacksAgainst: "advantage", dexSaves: "disadvantage" },
  },
  {
    id: "stunned",
    name: "Stunned",
    summary: "Incapacitated, auto-fail Str and Dex saves, and attacks against you have Advantage.",
    effects: { includes: ["incapacitated"], autoFailStrDexSaves: true, attacksAgainst: "advantage" },
  },
  {
    id: "unconscious",
    name: "Unconscious",
    summary:
      "Incapacitated and Prone; you drop what you hold (and stay Prone when it ends). Speed 0, auto-fail Str and Dex saves, attacks against you have Advantage, and hits from within 5 ft are Critical Hits.",
    effects: {
      includes: ["incapacitated", "prone"],
      speedZero: true,
      autoFailStrDexSaves: true,
      attacksAgainst: "advantage",
      autoCritWithin5ft: true,
    },
  },
];

export const getCondition = (id: string) => CONDITIONS.find((c) => c.id === id);

/** Exhaustion penalties: D20 Tests −2 per level, Speed −5 ft per level; level 6 is death. */
export function exhaustionPenalty(level: number): { d20: number; speed: number; dead: boolean } {
  const l = Math.max(0, Math.min(6, level));
  return { d20: -2 * l, speed: -5 * l, dead: l >= 6 };
}
