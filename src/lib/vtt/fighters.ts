// What a token brings to a fight: AC, saves, attacks, damage defenses and conditions. Characters
// come from their sheet and play state; monsters from their SRD stat block; other tokens from what
// the DM typed in. Server-side (the monster list is large).
import { defenseAgainst } from "../character/hazards";
import { activeConditions, type PlayState } from "../character/play";
import type { Resource } from "../character/rules";
import type { Character } from "../character/schema";
import { getMonster, type Monster } from "../rules/monstersSrd";
import type { Ability } from "../rules/types";
import { abilityMod, monsterDefenses, parseDamage, parseRange, type DamagePart, type Defenses, type Reach } from "./combat";
import { isDown, type MapToken } from "./map";
import { sheetOf } from "./party";
import { spellActions } from "./spellActions";
import { castableSpells } from "./spells";

export interface FighterAttack {
  name: string;
  bonus: number;
  reach: Reach;
  damage: DamagePart[];
  conditional?: (DamagePart & { when: string })[];
  /** Critical Hit on this natural roll or higher (Improved Critical: 19). */
  critFrom: number;
  /** A leveled spell's later use (Witch Bolt's bolt each turn): what it takes, and its Concentration. */
  later?: SpellLater;
}

export interface SpellLater {
  spell: string;
  use: "action" | "bonus" | "free";
  concentration: boolean;
}

export interface FighterSave {
  name: string;
  ability: Ability;
  dc: number;
  damage: DamagePart[];
  half: boolean;
  area?: string;
  /** No save: everyone picked takes the damage (Magic Missile, a smite). */
  auto?: boolean;
  later?: SpellLater;
}

export interface Fighter {
  token: MapToken;
  name: string;
  kind: "pc" | "monster" | "npc";
  /** Characters and their allies against everyone else. */
  side: "party" | "foes";
  ac?: number;
  conditions: string[];
  saves: Record<Ability, number>;
  initMod: number;
  initAdvantage: boolean;
  dex: number;
  attacks: FighterAttack[];
  saveActions: FighterSave[];
  defenses: Defenses;
  /** Out of the fight (a monster at 0 HP). */
  out: boolean;
  /** Took the Dodge action (a character's sheet; a monster's comes from the fight's tracking). */
  dodging?: boolean;
  pc?: { character: Character & { ownerId: string }; play: PlayState; maxHp: number; resources: Resource[] };
  monster?: Monster;
}

const ABILITIES: Ability[] = ["str", "dex", "con", "int", "wis", "cha"];

export function pcFighter(token: MapToken, character: Character & { ownerId: string }): Fighter {
  const { s, play, maxHp, fx, input, level } = sheetOf(character);
  const conditions = activeConditions(play, maxHp);
  const attacks: FighterAttack[] = [];
  const saveActions: FighterSave[] = [];
  for (const a of s.attacks) {
    const damage = parseDamage(a.damage);
    if (a.save && damage.length) {
      saveActions.push({ name: a.name, ability: a.save.ability, dc: a.save.dc, damage, half: false });
      continue;
    }
    if (a.attack === undefined) continue;
    const range = a.range ?? "5 ft";
    // Ranged weapons and spell attacks with a range; thrown weapons can be used both ways.
    const rangedOnly = /^\d+\/\d+ ft/.test(range) || (a.kind === "cantrip" && !/^(Touch|Self|5 ft)/i.test(range));
    const reach = rangedOnly ? parseRange(range, true) : parseRange(/^Touch/i.test(range) ? "5 ft" : range, false);
    const crit = a.notes.map((n) => /Critical Hit on (\d+)/.exec(n)?.[1]).find(Boolean);
    attacks.push({ name: a.name, bonus: a.attack, reach, damage, critFrom: crit ? Number(crit) : 20 });
  }
  // Leveled damage spells, at the slot level last cast.
  for (const sa of spellActions(castableSpells(input, level, s.featureSpells), s, play)) {
    const damage = parseDamage(sa.damage);
    const later = sa.later ? { later: { spell: sa.spell, use: sa.later, concentration: sa.concentration } } : {};
    if (sa.save) saveActions.push({ name: sa.name, ability: sa.save.ability, dc: sa.save.dc, damage, half: sa.save.half, ...later });
    else if (sa.hit === "auto") saveActions.push({ name: sa.name, ability: "dex", dc: 0, damage, half: false, auto: true, ...later });
    else {
      const melee = sa.hit === "melee";
      const range = /^(Touch|Self)/i.test(sa.range) ? "5 ft" : sa.range;
      attacks.push({ name: sa.name, bonus: sa.bonus ?? 0, reach: parseRange(range, !melee), damage, critFrom: 20, ...later });
    }
  }
  const petrified = conditions.includes("petrified");
  return {
    token,
    name: character.name,
    kind: "pc",
    side: "party",
    ac: s.armorClass,
    conditions,
    saves: Object.fromEntries(ABILITIES.map((k) => [k, s.savingThrows[k].mod])) as Record<Ability, number>,
    initMod: s.initiative,
    initAdvantage: s.initiativeAdvantage,
    dex: s.scores.dex,
    attacks,
    saveActions,
    defenses: {
      against: (type) => {
        const d = defenseAgainst(s.defenses, type);
        return petrified && !d.includes("resistance") ? [...d, "resistance"] : d;
      },
      ...(s.damageReduction ? { reduction: { amount: s.damageReduction.amount, types: s.damageReduction.types } } : {}),
    },
    out: false,
    dodging: fx.dodging,
    pc: { character, play, maxHp, resources: s.resources },
  };
}

export function tokenFighter(token: MapToken): Fighter {
  const m = getMonster(token.monsterId);
  const conditions = token.conditions ?? [];
  const petrified = conditions.includes("petrified");
  if (!m) {
    return {
      token,
      name: token.name,
      kind: "npc",
      side: token.ownerId ? "party" : "foes",
      ac: token.ac,
      conditions,
      saves: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 },
      initMod: 0,
      initAdvantage: false,
      dex: 10,
      attacks: [],
      saveActions: [],
      defenses: monsterDefenses({}, petrified),
      out: isDown(token),
    };
  }
  const attacks: FighterAttack[] = [];
  const saveActions: FighterSave[] = [];
  for (const r of m.rolls ?? []) {
    if (r.kind === "attack" && r.bonus !== undefined) {
      attacks.push({
        name: r.name,
        bonus: r.bonus,
        reach: { ...(r.melee ? { reach: r.reach ?? 5 } : {}), ...(r.range ? { range: r.range } : {}) },
        damage: r.damage,
        ...(r.conditional ? { conditional: r.conditional } : {}),
        critFrom: 20,
      });
    } else if (r.kind === "save" && r.ability && r.dc) {
      saveActions.push({ name: r.name, ability: r.ability, dc: r.dc, damage: r.damage, half: !!r.half, area: r.area });
    }
  }
  return {
    token,
    name: token.name,
    kind: "monster",
    side: token.ownerId ? "party" : "foes",
    ac: token.ac ?? m.ac,
    conditions,
    saves: Object.fromEntries(ABILITIES.map((k) => [k, m.saves?.[k] ?? abilityMod(m.scores[k])])) as Record<Ability, number>,
    initMod: m.initiative,
    initAdvantage: false,
    dex: m.scores.dex,
    attacks,
    saveActions,
    defenses: monsterDefenses(m, petrified),
    out: isDown(token),
    monster: m,
  };
}
