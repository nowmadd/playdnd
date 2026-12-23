// A character's table card: the numbers the DM and party need, worked out the way the sheet does.
import { effectiveInput, levelOf } from "../character/advancement";
import { bagOf } from "../character/inventory";
import { applyPlay, currentHp, emptyPlay, movementLeft, playEffects, slotKey, withMaxHp, type PlayState } from "../character/play";
import { deriveStats } from "../character/rules";
import type { Character } from "../character/schema";
import { getSpecies } from "../rules";
import { CONDITIONS } from "../rules/conditions";
import { tableFeatures } from "./features";
import { spellActions } from "./spellActions";
import { castableSpells } from "./spells";
import type { PartyCard } from "./table";

/** A short fingerprint of a long string (FNV-1a), to tell versions of a picture apart. */
function fingerprint(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return `${h.toString(36)}${s.length.toString(36)}`;
}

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
    attacks: [
      ...s.attacks.filter((a) => a.attack !== undefined || a.save).map((a) => ({ name: a.name, bonus: a.attack, damage: a.damage, range: a.range, ...(a.save ? { save: a.save } : {}) })),
      ...spellActions(castableSpells(input, level, s.featureSpells), s, play).map((a) => ({
        name: a.name,
        bonus: a.bonus,
        damage: a.damage,
        range: a.range,
        spell: a.spell,
        ...(a.save ? { save: a.save } : {}),
        ...(a.hit === "auto" ? { auto: true } : {}),
        ...(a.later ? { later: a.later } : {}),
        ...(a.note ? { note: a.note } : {}),
      })),
    ],
    spellDc: s.spell?.saveDc ?? s.otherCasting[0]?.saveDc,
    features: tableFeatures(s.resources, play),
    ...(c.portrait ? { portrait: fingerprint(c.portrait) } : {}),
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
