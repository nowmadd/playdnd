// Play-time state of a character (HP, conditions, spent resources) and the rules that change it.
// Rules from SRD 5.2 "Playing the Game" (Damage and Healing) and the Rules Glossary (Short Rest,
// Long Rest, conditions), CC-BY-4.0. Full wording: docs/srd/01-playing-the-game.md, 08-rules-glossary.md.
// Pure functions only, so the same code runs in the browser and on the server.

import { z } from "zod";
import { CONDITIONS, exhaustionPenalty, getCondition, type ConditionId } from "../rules/conditions";
import { ABILITIES, type Ability, type Skill } from "../rules/types";
import { itemSchema } from "./items";
import type { Attack, DerivedStats, Part, Resource } from "./rules";

export const CONDITION_IDS = CONDITIONS.map((c) => c.id).filter((id) => id !== "exhaustion") as [ConditionId, ...ConditionId[]];

export const playStateSchema = z.object({
  /** Current HP; absent means full. */
  hp: z.number().int().min(0).max(10000).optional(),
  tempHp: z.number().int().min(0).max(10000),
  deathSaves: z.object({ successes: z.number().int().min(0).max(3), failures: z.number().int().min(0).max(3) }),
  /** Stable at 0 HP: no more Death Saving Throws. */
  stable: z.boolean(),
  dead: z.boolean(),
  conditions: z.array(z.enum(CONDITION_IDS)).max(CONDITION_IDS.length),
  exhaustion: z.number().int().min(0).max(6),
  /** Spent spell slots by slot level ("1".."9", "pact" for Pact Magic). */
  slotsUsed: z.record(z.string().max(8), z.number().int().min(0).max(20)),
  /** Spent uses (or points) of limited-use resources, by resource name. */
  used: z.record(z.string().max(80), z.number().int().min(0).max(1000)),
  heroicInspiration: z.boolean(),
  /**
   * Why the prepared-spell list may change right now: a Long Rest or (Wizard Memorize Spell) a Short Rest
   * just finished, or a level was gained.
   * See ./prepare.ts for what each class may change.
   */
  prepare: z.enum(["longRest", "levelUp", "shortRest"]).optional(),
  /** Classes whose prepared spells already changed in this window (a multiclass character prepares per class). */
  prepareDone: z.array(z.string().max(40)).max(12).optional(),
  /** Diviner Portent: the d20 rolls recorded at the last Long Rest that haven't been used. */
  portent: z.array(z.number().int().min(1).max(20)).max(3).optional(),
  /**
   * A rest just finished and the character isn't back in action yet: choices that change "whenever you
   * finish a Long Rest" (Weapon Mastery, Aspect of the Wilds, a Circle of the Land's land) can change now.
   */
  rest: z.enum(["long", "short"]).optional(),
  /** Rest choices already changed since that rest, for rules that allow one change (Barbarian Weapon Mastery). */
  restChanged: z.array(z.string().max(40)).max(20).optional(),
  /** Experience Points (for tables that level by XP; the level-up page shows when there's enough). */
  xp: z.number().int().min(0).max(1_000_000).optional(),
  /** Coins on hand, in GP (absent: what's left of the starting gold). */
  gold: z.number().min(0).max(10_000_000).optional(),
  /** The inventory, once it differs from the starting equipment (see inventory.ts). */
  items: z.array(itemSchema).max(300).optional(),
  /** Wild Shape: the Beast form the druid is in right now. */
  wildShape: z.string().max(60).optional(),
  /** The familiar called (form and creature type); a Wild Companion's leaves at the next Long Rest. */
  familiar: z.object({ form: z.string().max(60), type: z.enum(["Celestial", "Fey", "Fiend"]), wildCompanion: z.boolean().optional() }).optional(),
  /** The one spell or effect being concentrated on; `saves` are the DCs of Constitution saves still owed for damage. */
  concentration: z
    .object({ id: z.string().max(80).optional(), name: z.string().max(80), saves: z.array(z.number().int().min(10).max(30)).max(20).optional() })
    .optional(),
  /** Cover right now; only the best degree counts. */
  cover: z.enum(["half", "three-quarters", "total"]).optional(),
  /** Hidden (Hide action): the check's total, which is the DC to find the character. */
  hidden: z.number().int().min(0).max(100).optional(),
  /** Took the Dodge action; ends at the start of the next turn. */
  dodging: z.boolean().optional(),
  burning: z.boolean().optional(),
  /** Exhaustion levels gained from suffocating: they all go when the character can breathe again. */
  suffocation: z.number().int().min(0).max(6).optional(),
  /** Exhaustion levels from hunger and thirst: they can't be removed before a full day's food or water. */
  hunger: z.number().int().min(0).max(6).optional(),
  thirst: z.number().int().min(0).max(6).optional(),
  /** Days in a row with nothing eaten. */
  foodless: z.number().int().min(0).max(1000).optional(),
  /** Hit Point maximum raised (Aid) or lowered (life drain) until a Long Rest. */
  maxHpChange: z.number().int().min(-10000).max(10000).optional(),
  /**
   * Ability scores changed by an effect: `change` adds or subtracts (a Shadow's Strength drain), `set`
   * makes a score a fixed value (a Potion of Giant Strength). Both end when the effect does.
   */
  scores: z
    .object({
      change: z.partialRecord(z.enum(ABILITIES), z.number().int().min(-30).max(30)).optional(),
      set: z.partialRecord(z.enum(ABILITIES), z.number().int().min(1).max(30)).optional(),
    })
    .optional(),
  /** Travel pace outside combat. */
  pace: z.enum(["fast", "normal", "slow"]).optional(),
  underwater: z.boolean().optional(),
  /** The last leveled spell cast and the slot level used: its damage at the table goes by that level. */
  lastCast: z.object({ spell: z.string().max(80), level: z.number().int().min(1).max(9) }).optional(),
  /** What's been used since the start of the character's turn. */
  turn: z
    .object({
      action: z.boolean().optional(),
      bonus: z.boolean().optional(),
      reaction: z.boolean().optional(),
      object: z.boolean().optional(),
      dash: z.boolean().optional(),
      moved: z.number().int().min(0).max(10000).optional(),
      /** Attacks made with this turn's Attack action (Extra Attack allows more than one). */
      attacks: z.number().int().min(0).max(10).optional(),
      /** A spell slot was spent on a spell this turn (only one per turn). */
      slotSpell: z.boolean().optional(),
      /** The spell cast this turn: its further attack rolls (more beams or rays) come with it. */
      cast: z.string().max(80).optional(),
      /** Took the Disengage action: moving doesn't provoke Opportunity Attacks this turn. */
      disengage: z.boolean().optional(),
      /** Rolled this turn's Death Saving Throw. */
      deathSave: z.boolean().optional(),
    })
    .optional(),
});

export type PlayState = z.infer<typeof playStateSchema>;

export const emptyPlay = (): PlayState => ({
  tempHp: 0,
  deathSaves: { successes: 0, failures: 0 },
  stable: false,
  dead: false,
  conditions: [],
  exhaustion: 0,
  slotsUsed: {},
  used: {},
  heroicInspiration: false,
});

export const currentHp = (p: PlayState, maxHp: number) => Math.min(p.hp ?? maxHp, maxHp);

const noDeathSaves = { successes: 0, failures: 0 };

/** Dying ends Attunement to every magic item. */
export function endAttunementOnDeath(before: PlayState, after: PlayState): PlayState {
  if (before.dead || !after.dead || !after.items?.some((i) => i.attuned)) return after;
  return { ...after, items: after.items.map((i) => (i.attuned ? { ...i, attuned: undefined } : i)) };
}

/**
 * What follows from any change, however it happened: dying or becoming Incapacitated ends Concentration,
 * Wild Shape and Dodge, dying ends Attunement, and waking from Unconscious leaves you Prone.
 */
export function settle(before: PlayState, after: PlayState): PlayState {
  if (after === before) return after;
  let next = endAttunementOnDeath(before, after);
  const now = activeConditions(next, Infinity);
  if (next.dead || now.includes("incapacitated")) {
    if (next.concentration || next.wildShape || next.dodging) next = { ...next, concentration: undefined, wildShape: undefined, dodging: undefined };
  }
  if (next.dead && next.hidden !== undefined) next = { ...next, hidden: undefined };
  const woke = activeConditions(before, Infinity).includes("unconscious") && !next.dead && !now.includes("unconscious");
  if (woke && !next.conditions.includes("prone")) next = { ...next, conditions: [...next.conditions, "prone"] };
  // Exhaustion lowered by hand can't leave more hunger or thirst levels than there are.
  if (lockedExhaustion(next) > next.exhaustion) {
    const thirst = Math.min(next.thirst ?? 0, next.exhaustion);
    next = { ...next, thirst, hunger: Math.min(next.hunger ?? 0, next.exhaustion - thirst) };
  }
  return next;
}

/** Exhaustion levels that resting can't remove yet (hunger and thirst). */
export const lockedExhaustion = (p: PlayState) => (p.hunger ?? 0) + (p.thirst ?? 0);

/** Exhaustion after losing `levels` by resting: hunger and thirst levels stay until the character eats and drinks. */
const restedExhaustion = (p: PlayState, levels: number) => Math.max(Math.min(p.exhaustion, lockedExhaustion(p)), p.exhaustion - levels, 0);

/** Brought back from death with 1 HP (Revivify, Raise Dead): 1 Exhaustion level fewer. */
export const revive = (p: PlayState): PlayState => ({ ...p, dead: false, stable: false, hp: 1, exhaustion: Math.max(0, p.exhaustion - 1), deathSaves: noDeathSaves });

/** Rolling Initiative puts the character back in action: a rest that just finished is over, and so is traveling. */
export const rollInitiative = (p: PlayState, resources: Resource[] = [], opts: InitiativeOptions = {}): PlayState =>
  initiativeRegains({ ...backInAction(p), pace: undefined, turn: {} }, resources, opts);

export interface InitiativeOptions {
  /** Optional features used on this roll (Uncanny Metabolism, Persistent Rage). */
  use?: string[];
  /** HP rolled for an optional feature that heals (Uncanny Metabolism), and the HP maximum. */
  healing?: number;
  maxHp?: number;
}

/** Optional Initiative features the character can use right now (a use left, and something to regain). */
export const initiativeOptions = (p: PlayState, resources: Resource[]) => resources.filter((r) => r.onInitiative?.optional && usesLeft(p, r) > 0);

/**
 * Uses regained when rolling Initiative (Superior Inspiration, Perfect Focus, Evergreen Wild Shape, Boon of
 * Fate…): each tops its target up to `upTo` left. Optional ones apply only when chosen, and spend a use.
 */
export function initiativeRegains(p: PlayState, resources: Resource[], opts: InitiativeOptions = {}): PlayState {
  const use = new Set(opts.use ?? []);
  const used = { ...p.used };
  let out = p;
  const chosen = resources.filter((r) => r.onInitiative?.optional && use.has(r.name) && usesLeft(p, r) > 0);
  for (const r of resources) {
    const rule = r.onInitiative;
    if (!rule) continue;
    if (rule.optional && !chosen.includes(r)) continue;
    if (rule.unless && chosen.some((c) => c.name === rule.unless)) continue;
    const target = resources.find((t) => t.name === rule.target);
    if (!target?.uses) continue;
    const want = rule.upTo === "all" ? target.uses : Math.min(target.uses, rule.upTo);
    const left = target.uses - (used[target.name] ?? 0);
    if (left < want) used[target.name] = target.uses - want;
    if (rule.optional) used[r.name] = (used[r.name] ?? 0) + 1;
    if (rule.heal && opts.healing && opts.maxHp) out = heal(out, opts.healing, opts.maxHp);
  }
  return { ...out, used };
}

/** The start of a turn: action, Bonus Action, Reaction and movement are back; Dodge and a held spell run out. */
export const startTurn = (p: PlayState): PlayState => ({
  ...p,
  turn: {},
  dodging: undefined,
  concentration: p.concentration?.name === READIED_SPELL ? undefined : p.concentration,
});
export const READIED_SPELL = "Readied spell";

/** Movement left this turn: Speed, twice with Dash, less what's been used. */
export const movementLeft = (p: PlayState, speed: number) => Math.max(0, speed * (p.turn?.dash ? 2 : 1) - (p.turn?.moved ?? 0));

/** End Prone. During a turn it uses up movement equal to half the Speed (`cost`: 5 ft with Athlete). */
export const standUp = (p: PlayState, speed: number, cost = Math.floor(speed / 2)): PlayState => ({
  ...p,
  conditions: p.conditions.filter((c) => c !== "prone"),
  ...(p.turn ? { turn: { ...p.turn, moved: (p.turn.moved ?? 0) + cost } } : {}),
});

/** Someone passed the DC 10 Medicine check (Help action), or cast Spare the Dying. */
export const stabilize = (p: PlayState): PlayState => (p.dead || p.hp !== 0 ? p : { ...p, stable: true, deathSaves: noDeathSaves });

/** Raise or lower the Hit Point maximum. A maximum of 0 is death. */
export function changeMaxHp(p: PlayState, change: number, baseMax: number): PlayState {
  const max = baseMax + change;
  const hp = Math.min(currentHp(p, baseMax + (p.maxHpChange ?? 0)), Math.max(0, max));
  return { ...p, maxHpChange: change || undefined, hp, ...(max <= 0 ? { dead: true, stable: false } : {}) };
}

/** The sheet with that change in its Hit Point maximum. */
export function withMaxHp(s: DerivedStats, p: PlayState): DerivedStats {
  if (!p.maxHpChange) return s;
  const maxHp = Math.max(1, s.maxHp + p.maxHpChange);
  return { ...s, maxHp, breakdown: { ...s.breakdown, maxHp: [...s.breakdown.maxHp, { label: "Changed until a Long Rest", value: maxHp - s.maxHp }] } };
}

/** DC of the Constitution save that keeps Concentration after damage: half of it, from 10 to 30. */
export const concentrationDc = (damage: number) => Math.min(30, Math.max(10, Math.floor(damage / 2)));

/** Start concentrating; whatever you concentrated on before ends. */
export const concentrate = (p: PlayState, name: string, id?: string): PlayState => ({ ...p, concentration: { name, ...(id ? { id } : {}) } });

export const endConcentration = (p: PlayState): PlayState => ({ ...p, concentration: undefined });

/** The first owed Concentration save: a success crosses it off, a failure ends Concentration. */
export function concentrationSave(p: PlayState, success: boolean): PlayState {
  if (!p.concentration?.saves?.length) return p;
  if (!success) return endConcentration(p);
  const saves = p.concentration.saves.slice(1);
  return { ...p, concentration: { ...p.concentration, saves: saves.length ? saves : undefined } };
}

/** The Hide action: DC 15 or higher hides you, and your total is the DC to find you. */
export const hide = (p: PlayState, total: number): PlayState => ({ ...p, hidden: total >= 15 ? total : undefined });

/**
 * The chance to change prepared spells comes "whenever you finish a Long Rest": once the character is
 * back in action (takes damage, spends a slot or resource, rests again) that moment has passed.
 * A level-up swap stays open until it's used.
 */
function backInAction(p: PlayState): PlayState {
  const window = p.prepare === "longRest" || p.prepare === "shortRest";
  if (!window && !p.rest && !p.restChanged) return p;
  const next = { ...p };
  if (window) {
    delete next.prepare;
    delete next.prepareDone;
  }
  delete next.rest;
  delete next.restChanged;
  return next;
}

/** Temporary HP are lost first; at 0 HP damage causes Death Save failures; massive damage kills. */
export function takeDamage(p: PlayState, amount: number, maxHp: number, critical = false): PlayState {
  const next = damage(p, amount, maxHp, critical);
  if (next === p) return p;
  // At 0 HP the character is Incapacitated, which ends Wild Shape and Concentration.
  if (next.hp === 0) return next.wildShape || next.concentration ? endConcentration(leaveWildShape(next)) : next;
  // Damage calls for a save to keep Concentration, even when Temporary HP absorb it.
  const c = next.concentration;
  return c ? { ...next, concentration: { ...c, saves: [...(c.saves ?? []), concentrationDc(amount)].slice(0, 20) } } : next;
}

function damage(p: PlayState, amount: number, maxHp: number, critical: boolean): PlayState {
  if (p.dead || amount <= 0) return p;
  p = backInAction(p);
  const hp = currentHp(p, maxHp);
  const fromTemp = Math.min(p.tempHp, amount);
  const rest = amount - fromTemp;
  const tempHp = p.tempHp - fromTemp;
  if (rest === 0) return { ...p, tempHp };

  if (hp === 0) {
    // Damage at 0 HP: one failure (two on a Critical Hit); death if it equals or exceeds the HP maximum.
    if (rest >= maxHp) return { ...p, tempHp, dead: true, stable: false };
    const failures = Math.min(3, p.deathSaves.failures + (critical ? 2 : 1));
    return { ...p, tempHp, stable: false, deathSaves: { ...p.deathSaves, failures }, dead: failures >= 3 };
  }

  const left = hp - rest;
  if (left > 0) return { ...p, tempHp, hp: left };
  // Massive Damage: the remainder past 0 equals or exceeds the HP maximum.
  if (-left >= maxHp) return { ...p, tempHp, hp: 0, dead: true };
  return { ...p, tempHp, hp: 0, stable: false, deathSaves: noDeathSaves };
}

/** Healing can't exceed the maximum; any healing at 0 HP ends dying and resets Death Saves. */
export function heal(p: PlayState, amount: number, maxHp: number): PlayState {
  if (p.dead || amount <= 0) return p;
  return { ...p, hp: Math.min(maxHp, currentHp(p, maxHp) + amount), stable: false, deathSaves: noDeathSaves };
}

/** Temporary HP don't stack: the player picks which to keep, so the new value replaces the old. */
export const setTempHp = (p: PlayState, amount: number): PlayState => ({ ...p, tempHp: Math.max(0, Math.floor(amount)) });

/** A Death Saving Throw: 10+ succeeds, 1 is two failures, 20 regains 1 HP. Three successes: Stable. */
export function deathSave(p: PlayState, roll: number, maxHp: number): PlayState {
  if (p.dead || p.stable || currentHp(p, maxHp) > 0) return p;
  if (roll >= 20) return { ...p, hp: 1, deathSaves: noDeathSaves, stable: false };
  if (roll >= 10) {
    const successes = p.deathSaves.successes + 1;
    return successes >= 3 ? { ...p, stable: true, deathSaves: noDeathSaves } : { ...p, deathSaves: { ...p.deathSaves, successes } };
  }
  const failures = Math.min(3, p.deathSaves.failures + (roll <= 1 ? 2 : 1));
  return { ...p, deathSaves: { ...p.deathSaves, failures }, dead: failures >= 3 };
}

/**
 * Drop to 1 HP instead of 0 (Relentless Endurance, Last Stand), right after falling to 0: not once Death
 * Saves have started. Last Stand also restores half the HP maximum.
 */
export function endure(p: PlayState, r: Resource, maxHp: number): PlayState {
  const fresh = !p.stable && p.deathSaves.successes === 0 && p.deathSaves.failures === 0;
  if (p.dead || !r.atZeroHp || currentHp(p, maxHp) > 0 || !fresh || usesLeft(p, r) <= 0) return p;
  const spent = spend(p, r.name, r.uses ?? 1);
  return heal(spent, 1 + (r.atZeroHp.halfMax ? Math.floor(maxHp / 2) : 0), maxHp);
}

/** Damage reduction from an attack (Heavy Armor Master), applied before Resistance. */
export const reduceDamage = (amount: number, type: string, reduction?: { amount: number; types: string[] }) =>
  reduction && reduction.types.includes(type) ? Math.max(0, amount - reduction.amount) : amount;

/** HP regained from one Hit Point Die: the roll plus Constitution modifier, minimum 1. */
export const hitDieHealing = (roll: number, conMod: number) => Math.max(1, roll + conMod);

export const usesLeft = (p: PlayState, r: Resource) => Math.max(0, (r.uses ?? 0) - (p.used[r.name] ?? 0));

export function spend(p: PlayState, name: string, max: number, amount = 1): PlayState {
  const used = Math.max(0, Math.min(max, (p.used[name] ?? 0) + amount));
  return { ...(amount > 0 ? backInAction(p) : p), used: { ...p.used, [name]: used } };
}

/**
 * Wild Shape: spend a use, take a known form and gain Temporary HP (they don't stack: keep the higher).
 * Returns the state unchanged when no use is left.
 */
export function enterWildShape(p: PlayState, form: string, resourceName: string, maxUses: number, tempHp: number): PlayState {
  if ((p.used[resourceName] ?? 0) >= maxUses) return p;
  const spent = spend(p, resourceName, maxUses);
  return { ...spent, wildShape: form, tempHp: Math.max(spent.tempHp, tempHp) };
}

/** Leave Wild Shape (a Bonus Action, Incapacitated, or the time runs out). */
export const leaveWildShape = (p: PlayState): PlayState => {
  const next = { ...p };
  delete next.wildShape;
  return next;
};

export function spendSlot(p: PlayState, key: string, max: number, amount = 1): PlayState {
  const used = Math.max(0, Math.min(max, (p.slotsUsed[key] ?? 0) + amount));
  const next = { ...(amount > 0 ? backInAction(p) : p), slotsUsed: { ...p.slotsUsed, [key]: used } };
  // One spell slot per turn: remember it was spent during this turn.
  return amount > 0 && used > (p.slotsUsed[key] ?? 0) && p.turn ? { ...next, turn: { ...p.turn, slotSpell: true } } : next;
}

export const slotKey = (slot: { level: number; pact?: boolean }) => (slot.pact ? "pact" : String(slot.level));

/** You need at least 1 HP to start a Short or Long Rest. */
export const canRest = (p: PlayState, maxHp: number) => !p.dead && currentHp(p, maxHp) > 0;

/**
 * Finish a Short Rest. `hitDiceSpent` and `healing` come from the Hit Point Dice rolled during it.
 * Short-rest resources and Pact Magic slots come back; Rage, Second Wind and others regain one use.
 * `opts.exhaustion` is lost (Ranger Tireless) and `opts.tempHp` gained (Celestial Resilience).
 */
export function shortRest(p: PlayState, resources: Resource[], maxHp: number, hitDiceSpent: number | Record<string, number> = 0, healing = 0, opts: { memorize?: boolean; exhaustion?: number; tempHp?: number } = {}): PlayState {
  if (!canRest(p, maxHp)) return p;
  const used = { ...p.used };
  for (const r of resources) {
    if (!used[r.name]) continue;
    if (r.reset === "short") used[r.name] = 0;
    else if (r.shortRegain) used[r.name] = Math.max(0, used[r.name] - r.shortRegain);
  }
  // Hit Point Dice spent, by pool name ("Hit Dice", or "Hit Dice (d8)" with several die sizes).
  for (const [name, n] of Object.entries(typeof hitDiceSpent === "number" ? { "Hit Dice": hitDiceSpent } : hitDiceSpent)) if (n) used[name] = (used[name] ?? 0) + n;
  const slotsUsed = { ...p.slotsUsed };
  delete slotsUsed.pact;
  const rested: PlayState = { ...backInAction(p), used, slotsUsed, hp: Math.min(maxHp, currentHp(p, maxHp) + healing), rest: "short", prepareDone: undefined };
  if (opts.exhaustion) rested.exhaustion = restedExhaustion(p, opts.exhaustion);
  // Temporary HP don't stack: keep the higher.
  if (opts.tempHp) rested.tempHp = Math.max(p.tempHp, opts.tempHp);
  // Wizard Memorize Spell: swap one prepared spell after a Short Rest (a pending level-up swap wins).
  return opts.memorize && !rested.prepare ? { ...rested, prepare: "shortRest" } : rested;
}

/**
 * Finish a Long Rest: all HP and Hit Point Dice back, Exhaustion −1, every slot and resource back,
 * Temporary HP end, and prepared spells can change. `heroicInspiration` is true for Humans (Resourceful);
 * `portent` holds a Diviner's new Portent rolls; `tempHp` is gained at the end (Celestial Resilience).
 * Sleeping makes you Unconscious, which ends Concentration; `awake` is true for elves (Trance), who keep it.
 */
export function longRest(p: PlayState, maxHp: number, opts: { heroicInspiration?: boolean; portent?: number[]; tempHp?: number; awake?: boolean } = {}): PlayState {
  if (!canRest(p, maxHp)) return p;
  return {
    ...p,
    hp: undefined,
    tempHp: opts.tempHp ?? 0,
    deathSaves: noDeathSaves,
    stable: false,
    exhaustion: restedExhaustion(p, 1),
    concentration: opts.awake ? p.concentration : undefined,
    cover: undefined,
    hidden: undefined,
    dodging: undefined,
    burning: undefined,
    maxHpChange: undefined,
    pace: undefined,
    turn: undefined,
    slotsUsed: {},
    used: {},
    heroicInspiration: p.heroicInspiration || !!opts.heroicInspiration,
    // "Whenever you finish a Long Rest, you can change your list of prepared spells" (a pending level-up swap is kept).
    prepare: p.prepare === "levelUp" ? "levelUp" : "longRest",
    prepareDone: undefined,
    // Portent: unused rolls are lost, and new ones are rolled.
    portent: opts.portent?.length ? opts.portent : undefined,
    rest: "long",
    restChanged: undefined,
    // Wild Companion: "the familiar vanishes when you finish a Long Rest".
    familiar: p.familiar?.wildCompanion ? undefined : p.familiar,
    // Fast Crafting (Crafter feat): what it made falls apart when you finish another Long Rest.
    items: p.items?.filter((i) => !i.temp),
  };
}

export function toggleCondition(p: PlayState, id: ConditionId): PlayState {
  const has = p.conditions.includes(id);
  return { ...p, conditions: has ? p.conditions.filter((c) => c !== id) : [...p.conditions, id] };
}

export const setExhaustion = (p: PlayState, level: number): PlayState => {
  const exhaustion = Math.max(0, Math.min(6, Math.floor(level)));
  return { ...p, exhaustion, dead: p.dead || exhaustion >= 6 };
};

/** Conditions in effect, including those another condition brings (Paralyzed → Incapacitated) and Unconscious at 0 HP. */
export function activeConditions(p: PlayState, maxHp: number): ConditionId[] {
  const set = new Set<ConditionId>(p.conditions);
  if (currentHp(p, maxHp) === 0 && !p.dead) set.add("unconscious");
  // Hidden creatures have the Invisible condition.
  if (p.hidden !== undefined) set.add("invisible");
  for (const id of [...set]) for (const inc of getCondition(id)?.effects.includes ?? []) set.add(inc);
  // Petrified gives Immunity to the Poisoned condition.
  if (set.has("petrified")) set.delete("poisoned");
  return [...set];
}

export interface PlayEffects {
  conditions: ConditionId[];
  /** Exhaustion penalty to every D20 Test (negative). */
  d20: number;
  speed: number;
  attackRolls?: "advantage" | "disadvantage";
  abilityChecks?: "disadvantage";
  initiative?: "advantage" | "disadvantage";
  /** Saving throws that automatically fail. */
  autoFailSaves: Ability[];
  disadvantageSaves: Ability[];
  /** Dexterity while dodging. */
  advantageSaves: Ability[];
  /** Added to AC and Dexterity saves by Half (+2) or Three-Quarters (+5) Cover. */
  coverBonus: number;
  cover?: PlayState["cover"];
  /** Dodging, and not Incapacitated or at Speed 0 (which end its benefits). */
  dodging: boolean;
  /** Advantage or Disadvantage on single skills from the travel pace. */
  skillModes: Partial<Record<Skill, "advantage" | "disadvantage">>;
  underwater: boolean;
  attacksAgainst: string[];
  noActions: boolean;
  /** Hits from within 5 ft are Critical Hits. */
  autoCrit: boolean;
  resistAll: boolean;
}

/** Combine opposite Advantage and Disadvantage: they cancel out. */
function combine(values: ("advantage" | "disadvantage" | undefined)[]) {
  const adv = values.includes("advantage");
  const dis = values.includes("disadvantage");
  return adv && dis ? undefined : adv ? "advantage" : dis ? "disadvantage" : undefined;
}

/** Travel pace: distance per minute (feet), hour and day (miles), and what it does to checks. */
export const PACE: Record<"fast" | "normal" | "slow", { minute: number; hour: number; day: number; skills: PlayEffects["skillModes"] }> = {
  fast: { minute: 400, hour: 4, day: 30, skills: { perception: "disadvantage", survival: "disadvantage", stealth: "disadvantage" } },
  normal: { minute: 300, hour: 3, day: 24, skills: { stealth: "disadvantage" } },
  slow: { minute: 200, hour: 2, day: 18, skills: { perception: "advantage", survival: "advantage" } },
};

/** Half Cover +2, Three-Quarters Cover +5. Total Cover can't be targeted directly, so there's nothing to add. */
const COVER_BONUS = { none: 0, half: 2, "three-quarters": 5, total: 0 } as const;

/** What the active conditions, cover and Exhaustion change on the sheet. */
export function playEffects(p: PlayState, maxHp: number, baseSpeed: number): PlayEffects {
  const conditions = activeConditions(p, maxHp);
  const effects = conditions.map((id) => getCondition(id)?.effects ?? {});
  const ex = exhaustionPenalty(p.exhaustion);
  const speedZero = effects.some((e) => e.speedZero);
  const autoFail = effects.some((e) => e.autoFailStrDexSaves);
  const dexDis = effects.some((e) => e.dexSaves === "disadvantage");
  const speed = speedZero ? 0 : Math.max(0, baseSpeed + ex.speed);
  const noActions = effects.some((e) => e.noActions);
  const dodging = !!p.dodging && !p.dead && !noActions && speed > 0;
  return {
    conditions,
    d20: ex.d20,
    speed,
    attackRolls: combine(effects.map((e) => e.ownAttacks)),
    abilityChecks: effects.some((e) => e.abilityChecks) ? "disadvantage" : undefined,
    // Initiative is a Dexterity check, so Disadvantage on ability checks counts too.
    initiative: combine(effects.flatMap((e) => [e.initiative, e.abilityChecks])),
    autoFailSaves: autoFail ? ["str", "dex"] : [],
    disadvantageSaves: !autoFail && dexDis ? ["dex"] : [],
    advantageSaves: !autoFail && dodging ? ["dex"] : [],
    coverBonus: COVER_BONUS[p.cover ?? "none"],
    cover: p.cover,
    dodging,
    skillModes: p.pace ? PACE[p.pace].skills : {},
    underwater: !!p.underwater,
    attacksAgainst: [...new Set([...effects.flatMap((e) => (e.attacksAgainst ? [e.attacksAgainst] : [])), ...(dodging ? ["disadvantage if you can see the attacker (Dodge)"] : [])])],
    noActions,
    autoCrit: effects.some((e) => e.autoCritWithin5ft),
    resistAll: effects.some((e) => e.resistAllDamage),
  };
}

/** Fighting underwater: how a weapon attack is hampered. */
function underwaterNote(a: Attack, s: DerivedStats): string | undefined {
  if (a.kind !== "weapon" && a.kind !== "item") return undefined;
  const normal = /(\d+)\/\d+/.exec(a.range ?? "")?.[1];
  const shot = `Disadvantage, and an automatic miss beyond ${normal} ft`;
  if (normal && !/^(5 ft|Reach)/.test(a.range ?? "")) return `Underwater: ${shot}.`;
  const swims = s.movement.some((m) => /Swim Speed/.test(m) && !/\bwhile\b/.test(m));
  const melee = swims || a.damage.includes("Piercing") ? undefined : "Disadvantage";
  const parts = [melee, normal && `when thrown, ${shot}`].filter(Boolean).join("; ");
  return parts ? `Underwater: ${parts}.` : undefined;
}

/** The sheet's numbers with Exhaustion applied to every D20 Test (checks, saves, attacks, Initiative) and to Speed, and cover to AC and Dexterity saves. */
export function applyPlay(s: DerivedStats, fx: PlayEffects): DerivedStats {
  if (fx.d20 === 0 && fx.speed === s.speed && !fx.coverBonus && !fx.underwater) return s;
  const d = fx.d20;
  // Tooltips name what conditions change, so their parts still add up to the number shown.
  const tired = (parts: Part[]) => (d ? [...parts, { label: "Exhaustion", value: d }] : parts);
  const each = <K extends string>(all: Record<K, Part[]>) => Object.fromEntries(Object.entries<Part[]>(all).map(([k, v]) => [k, tired(v)])) as Record<K, Part[]>;
  const b = s.breakdown;
  const cover: Part[] = fx.coverBonus ? [{ label: "Cover", value: fx.coverBonus }] : [];
  const saves = each(b.savingThrows);
  return {
    ...s,
    armorClass: s.armorClass + fx.coverBonus,
    breakdown: {
      ...b,
      armorClass: [...b.armorClass, ...cover],
      initiative: tired(b.initiative),
      speed: fx.speed === s.speed ? b.speed : [...b.speed, { label: "Conditions and Exhaustion", value: fx.speed - s.speed }],
      savingThrows: { ...saves, dex: [...saves.dex, ...cover] },
      skills: each(b.skills),
    },
    speed: fx.speed,
    initiative: s.initiative + d,
    savingThrows: Object.fromEntries(ABILITIES.map((a) => [a, { ...s.savingThrows[a], mod: s.savingThrows[a].mod + d + (a === "dex" ? fx.coverBonus : 0) }])) as DerivedStats["savingThrows"],
    skills: Object.fromEntries(Object.entries(s.skills).map(([k, v]) => [k, { ...v, mod: v.mod + d }])) as DerivedStats["skills"],
    defenses: fx.underwater ? [...s.defenses, "Underwater: Resistance to Fire damage"] : s.defenses,
    attacks: s.attacks.map((a) => {
      const wet = fx.underwater ? underwaterNote(a, s) : undefined;
      const noted = wet ? { ...a, notes: [...a.notes, wet] } : a;
      return a.attack === undefined ? noted : { ...noted, attack: a.attack + d, hitParts: a.hitParts && tired(a.hitParts) };
    }),
    spell: s.spell && { ...s.spell, attack: s.spell.attack + d },
    spellcasting: s.spellcasting.map((c) => ({ ...c, attack: c.attack + d })),
    otherCasting: s.otherCasting.map((c) => ({ ...c, attack: c.attack + d })),
  };
}
