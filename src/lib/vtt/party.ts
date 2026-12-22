// A character's table card: the numbers the DM and party need, worked out the way the sheet does.
import { effectiveInput, levelOf } from "../character/advancement";
import { bagOf } from "../character/inventory";
import { applyPlay, currentHp, emptyPlay, movementLeft, playEffects, slotKey, withMaxHp, type PlayState } from "../character/play";
import { deriveStats } from "../character/rules";
import type { Character } from "../character/schema";
import { getSpecies } from "../rules";
import { CONDITIONS } from "../rules/conditions";
import { castableSpells } from "./spells";
import type { PartyCard } from "./table";

/** A character's sheet numbers with play state applied (conditions, Exhaustion, items), as the sheet shows them. */
export function sheetOf(c: Character, play: PlayState = c.play ?? emptyPlay()) {
  const input = effectiveInput(c, c.advancement, c.current);
  const level = levelOf(c.advancement);
  const built = deriveStats(input, level, bagOf(input, play), play.scores);
  const base = withMaxHp(built, play);
  const fx = playEffects(play, base.maxHp, base.speed);
  return { input, level, play, s: applyPlay(base, fx), fx, maxHp: base.maxHp };
}

export function partyCard(c: Character & { ownerId: string }, ownerName: string): PartyCard {
  const { input, level, play, s } = sheetOf(c);
  const classes = s.classes
    .map((k) => `${k.name}${k.subclass ? ` (${k.subclass})` : ""}`)
    .join(" / ");
  return {
    characterId: c.id,
    ownerId: c.ownerId,
    ownerName,
    name: c.name,
    summary: `Level ${level} ${getSpecies(c.speciesId)?.name ?? ""} ${classes}`.replace(/\s+/g, " ").trim(),
    level,
    hp: currentHp(play, s.maxHp),
    maxHp: s.maxHp,
    tempHp: play.tempHp,
    armorClass: s.armorClass,
    initiative: s.initiative,
    passivePerception: s.passivePerception,
    speed: s.speed,
    conditions: play.conditions.map((id) => CONDITIONS.find((k) => k.id === id)?.name ?? id),
    conditionIds: play.conditions,
    exhaustion: play.exhaustion,
    ...(play.concentration ? { concentration: play.concentration.name } : {}),
    ...(play.concentration?.saves?.length ? { concentrationSave: play.concentration.saves[0] } : {}),
    dodging: !!play.dodging,
    dead: play.dead,
    stable: play.stable,
    deathSaves: play.deathSaves,
    attacks: s.attacks.filter((a) => a.attack !== undefined || a.save).map((a) => ({ name: a.name, bonus: a.attack, damage: a.damage, range: a.range, ...(a.save ? { save: a.save } : {}) })),
    spellDc: s.spell?.saveDc ?? s.otherCasting[0]?.saveDc,
    slots: s.spellSlots.map((k) => {
      const key = slotKey(k);
      return { key, level: k.level, count: k.count, used: Math.min(k.count, play.slotsUsed[key] ?? 0), ...(k.pact ? { pact: true } : {}) };
    }),
    turn: { action: !!play.turn?.action, bonus: !!play.turn?.bonus, reaction: !!play.turn?.reaction, dash: !!play.turn?.dash, disengage: !!play.turn?.disengage, deathSave: !!play.turn?.deathSave },
    movementLeft: movementLeft(play, s.speed),
    heroicInspiration: play.heroicInspiration,
    spells: castableSpells(input, level, s.featureSpells),
    abilities: (["str", "dex", "con", "int", "wis", "cha"] as const).map((ability) => ({ ability, mod: s.modifiers[ability], save: s.savingThrows[ability].mod, proficient: s.savingThrows[ability].proficient })),
  };
}
