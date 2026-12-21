// The rules glossary in play: Concentration, cover, hiding, damage defenses, movement and hazards.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WEAPONS, getWeapon } from "../rules";
import { GLOSSARY, searchGlossary } from "../rules/glossary";
import { adjustDamage, breathMinutes, breathe, defenseAgainst, endOfDay, extinguish, fallDice, land, movementOf, passiveScore, skillMode, specialSpeed, suffocate } from "./hazards";
import {
  READIED_SPELL,
  applyPlay,
  changeMaxHp,
  concentrate,
  concentrationDc,
  concentrationSave,
  emptyPlay,
  heal,
  hide,
  longRest,
  movementLeft,
  playEffects,
  playStateSchema,
  revive,
  setExhaustion,
  settle,
  shortRest,
  stabilize,
  standUp,
  startTurn,
  takeDamage,
  toggleCondition,
  withMaxHp,
  type PlayState,
} from "./play";
import { deriveStats, sumParts } from "./rules";
import { hero } from "./testing";

const MAX = 20;
const fresh = (extra: Partial<PlayState> = {}): PlayState => ({ ...emptyPlay(), ...extra });
/** A change made the way the sheet makes it. */
const change = (p: PlayState, f: (p: PlayState) => PlayState) => settle(p, f(p));

describe("Concentration", () => {
  const on = concentrate(fresh(), "Bless", "bless");
  it("the save DC is half the damage, from 10 to 30", () => {
    expect([1, 21, 22, 45, 100].map(concentrationDc)).toEqual([10, 10, 11, 22, 30]);
  });
  it("damage asks for a save, also when Temporary HP absorb it", () => {
    expect(takeDamage(on, 5, MAX).concentration?.saves).toEqual([10]);
    expect(takeDamage({ ...on, tempHp: 10 }, 5, MAX).concentration?.saves).toEqual([10]);
    expect(takeDamage(on, 0, MAX)).toBe(on);
  });
  it("each hit needs its own save; a failure ends it", () => {
    const hit = takeDamage(takeDamage(on, 5, MAX), 6, MAX);
    expect(hit.concentration?.saves).toHaveLength(2);
    const one = concentrationSave(hit, true);
    expect(one.concentration?.saves).toHaveLength(1);
    expect(concentrationSave(one, true).concentration).toEqual({ id: "bless", name: "Bless", saves: undefined });
    expect(concentrationSave(one, false).concentration).toBeUndefined();
  });
  it("a new effect replaces the old one", () => {
    expect(concentrate(on, "Fly", "fly").concentration).toEqual({ id: "fly", name: "Fly" });
  });
  it("ends at 0 HP, when Incapacitated by any condition, and on death", () => {
    expect(change(on, (p) => takeDamage(p, MAX, MAX)).concentration).toBeUndefined();
    expect(change(on, (p) => toggleCondition(p, "stunned")).concentration).toBeUndefined();
    expect(change(on, (p) => setExhaustion(p, 6)).concentration).toBeUndefined();
    expect(change(on, (p) => toggleCondition(p, "poisoned")).concentration).toBeDefined();
  });
  it("sleeping through a Long Rest ends it, an elf's Trance doesn't", () => {
    expect(longRest(on, MAX).concentration).toBeUndefined();
    expect(longRest(on, MAX, { awake: true }).concentration).toBeDefined();
  });
});

describe("death, waking and conditions", () => {
  it("revival gives back 1 Exhaustion level less", () => {
    expect(revive(fresh({ dead: true, exhaustion: 6 })).exhaustion).toBe(5);
    expect(revive(fresh({ dead: true, exhaustion: 3 })).exhaustion).toBe(2);
    expect(revive(fresh({ dead: true }))).toMatchObject({ exhaustion: 0, hp: 1, dead: false });
  });
  it("dying of Exhaustion ends Wild Shape", () => {
    expect(change(fresh({ wildShape: "Wolf" }), (p) => setExhaustion(p, 6)).wildShape).toBeUndefined();
  });
  it("waking from Unconscious leaves you Prone", () => {
    expect(change(fresh({ hp: 0 }), (p) => heal(p, 5, MAX)).conditions).toEqual(["prone"]);
    expect(change(fresh({ conditions: ["unconscious"] }), (p) => toggleCondition(p, "unconscious")).conditions).toEqual(["prone"]);
    expect(change(fresh({ hp: 5 }), (p) => heal(p, 5, MAX)).conditions).toEqual([]);
  });
  it("Petrified is immune to Poisoned", () => {
    expect(playEffects(fresh({ conditions: ["petrified", "poisoned"] }), MAX, 30).conditions).not.toContain("poisoned");
  });
  it("Disadvantage on ability checks applies to Initiative, a Dexterity check", () => {
    expect(playEffects(fresh({ conditions: ["poisoned"] }), MAX, 30).initiative).toBe("disadvantage");
    expect(playEffects(fresh({ conditions: ["poisoned", "invisible"] }), MAX, 30).initiative).toBeUndefined();
  });
});

describe("hiding, dodging and cover", () => {
  it("DC 15 hides you, and hidden is Invisible", () => {
    expect(hide(fresh(), 14).hidden).toBeUndefined();
    const p = hide(fresh(), 17);
    expect(p.hidden).toBe(17);
    expect(playEffects(p, MAX, 30)).toMatchObject({ attackRolls: "advantage", initiative: "advantage" });
  });
  it("Dodge gives Advantage on Dexterity saves, but not at Speed 0 or when Incapacitated", () => {
    expect(playEffects(fresh({ dodging: true }), MAX, 30).advantageSaves).toEqual(["dex"]);
    expect(playEffects(fresh({ dodging: true, conditions: ["grappled"] }), MAX, 30).dodging).toBe(false);
    expect(change(fresh({ dodging: true }), (p) => toggleCondition(p, "incapacitated")).dodging).toBeUndefined();
  });
  it("cover adds 2 or 5 to AC and Dexterity saves only, and the tooltips still add up", () => {
    const s = deriveStats(hero("fighter", {}), 1);
    for (const [cover, bonus] of [["half", 2], ["three-quarters", 5], ["total", 0]] as const) {
      const c = applyPlay(s, playEffects(fresh({ cover, exhaustion: 1 }), s.maxHp, s.speed));
      expect(c.armorClass).toBe(s.armorClass + bonus);
      expect(c.savingThrows.dex.mod).toBe(s.savingThrows.dex.mod + bonus - 2);
      expect(c.savingThrows.str.mod).toBe(s.savingThrows.str.mod - 2);
      expect(sumParts(c.breakdown.armorClass)).toBe(c.armorClass);
      expect(sumParts(c.breakdown.savingThrows.dex)).toBe(c.savingThrows.dex.mod);
    }
  });
});

describe("damage defenses", () => {
  it("Resistance halves (round down) before Vulnerability doubles, each once", () => {
    expect(adjustDamage(7, ["resistance"])).toBe(3);
    expect(adjustDamage(7, ["resistance", "resistance"])).toBe(3);
    expect(adjustDamage(7, ["vulnerability"])).toBe(14);
    expect(adjustDamage(7, ["resistance", "vulnerability"])).toBe(6);
    expect(adjustDamage(7, ["immunity", "vulnerability"])).toBe(0);
  });
  it("reads always-on defenses from the sheet and leaves conditional ones out", () => {
    const list = ["Resistance: Necrotic, Radiant", "Aura of Warding: Resistance to Cold, Psychic and Thunder damage (allies too)", "While raging: Resistance to Bludgeoning, Piercing and Slashing", "Nature's Ward: Immunity to the Poisoned condition"];
    expect(defenseAgainst(list, "Radiant")).toEqual(["resistance"]);
    expect(defenseAgainst(list, "Thunder")).toEqual(["resistance"]);
    expect(defenseAgainst(list, "Bludgeoning")).toEqual([]);
    expect(defenseAgainst(list, "Poison")).toEqual([]);
    expect(defenseAgainst(list, "")).toEqual([]);
  });
});

describe("movement", () => {
  const base = { scores: { str: 15, dex: 18, con: 10, int: 10, wis: 10, cha: 10 }, modifiers: { str: 2, dex: 4, con: 0, int: 0, wis: 0, cha: 0 }, speed: 35, movement: [] as string[] };
  it("jumps, standing up and slow movement", () => {
    expect(movementOf(base)).toMatchObject({ longJump: { running: 15, standing: 7 }, highJump: { running: 5, standing: 2 }, standUp: 17, slow: 17, slowDifficult: 11, dash: 70 });
    expect(movementOf({ ...base, modifiers: { ...base.modifiers, str: -4 } }).highJump.running).toBe(0);
  });
  it("a Thief jumps with Dexterity", () => {
    expect(movementOf({ ...base, movement: ["Climb Speed equal to your Speed (Second-Story Work)"] }).longJump).toMatchObject({ running: 18, ability: "Dexterity" });
  });
  it("special speeds change by as much as Speed does", () => {
    const s = deriveStats(hero("fighter", {}), 1);
    const at = (p: PlayState) => applyPlay(s, playEffects(p, s.maxHp, s.speed));
    expect(specialSpeed("Climb Speed equal to your Speed (Roving)", at(fresh({ exhaustion: 1 })))).toBe(`Climb Speed ${s.speed - 5} ft (Roving)`);
    expect(specialSpeed("Fly Speed 20 ft (hover)", at(fresh()))).toBe("Fly Speed 20 ft (hover)");
    expect(specialSpeed("Fly Speed 20 ft (hover)", at(fresh({ exhaustion: 1 })))).toBe("Fly Speed 15 ft (hover)");
    expect(specialSpeed("Fly Speed 20 ft (hover)", at(fresh({ conditions: ["grappled"] })))).toBe("Fly Speed 0 ft (hover)");
  });
  it("Initiative score: 10 + modifier, ±5", () => {
    expect([passiveScore(3), passiveScore(3, "advantage"), passiveScore(3, "disadvantage")]).toEqual([13, 18, 8]);
  });
});

describe("hazards", () => {
  it("falling: 1d6 per 10 ft up to 20d6, Prone only when hurt", () => {
    expect([9, 10, 35, 500].map(fallDice)).toEqual([0, 1, 3, 20]);
    expect(land(fresh(), 5, MAX)).toMatchObject({ hp: 15, conditions: ["prone"] });
    expect(land(fresh(), 0, MAX).conditions).toEqual([]);
  });
  it("rolling a fire out leaves you Prone; being doused doesn't", () => {
    expect(extinguish(fresh({ burning: true }), true)).toMatchObject({ burning: undefined, conditions: ["prone"] });
    expect(extinguish(fresh({ burning: true }), false).conditions).toEqual([]);
  });
  it("suffocation: breath, a level each turn, all gone when you breathe", () => {
    expect([breathMinutes(3), breathMinutes(0), breathMinutes(-1)]).toEqual([4, 1, 0.5]);
    const p = suffocate(suffocate(fresh({ exhaustion: 1 })));
    expect(p).toMatchObject({ exhaustion: 3, suffocation: 2 });
    expect(breathe(p)).toMatchObject({ exhaustion: 1, suffocation: undefined });
    expect(suffocate(fresh({ exhaustion: 5 })).dead).toBe(true);
  });
  it("thirst can't be rested away until you drink in full", () => {
    const dry = endOfDay(fresh(), { food: "full", water: "little" });
    expect(dry).toMatchObject({ exhaustion: 1, thirst: 1 });
    expect(longRest(dry, MAX).exhaustion).toBe(1);
    expect(shortRest(dry, [], MAX, 0, 0, { exhaustion: 1 }).exhaustion).toBe(1);
    const half = endOfDay(dry, { food: "full", water: "half" });
    expect(longRest(half, MAX).exhaustion).toBe(1);
    expect(longRest(endOfDay(half, { food: "full", water: "full" }), MAX).exhaustion).toBe(0);
  });
  it("only the hunger and thirst levels are held back", () => {
    const p = { ...endOfDay(fresh(), { food: "full", water: "little" }), exhaustion: 3 };
    expect(longRest(longRest(longRest(p, MAX), MAX), MAX).exhaustion).toBe(1);
  });
  it("hunger: a save on too little food, and every day from the fifth without any", () => {
    expect(endOfDay(fresh(), { food: "little", water: "full", saved: true }).exhaustion).toBe(0);
    expect(endOfDay(fresh(), { food: "little", water: "full", saved: false })).toMatchObject({ exhaustion: 1, hunger: 1 });
    let p = fresh();
    const levels = Array.from({ length: 6 }, () => (p = endOfDay(p, { food: "none", water: "full" })).exhaustion);
    expect(levels).toEqual([0, 0, 0, 0, 1, 2]);
    expect(endOfDay(p, { food: "half", water: "full" })).toMatchObject({ foodless: undefined, hunger: 2 });
    expect(endOfDay(fresh({ foodless: 9 }), { food: "none", water: "little", immune: true }).exhaustion).toBe(0);
  });
  it("lowering Exhaustion by hand clears the held levels too", () => {
    const p = endOfDay(fresh(), { food: "little", water: "little" });
    expect(p.exhaustion).toBe(2);
    expect(change(p, (x) => setExhaustion(x, 1))).toMatchObject({ thirst: 1, hunger: 0 });
  });
  it("every new field can be saved", () => {
    const p = { ...takeDamage(concentrate(fresh(), "Bless", "bless"), 3, MAX), cover: "half", hidden: 18, dodging: true, burning: true, suffocation: 1, hunger: 1, thirst: 1, foodless: 2 };
    expect(playStateSchema.parse(p)).toEqual(p);
  });
});

describe("Playing the Game (chapter 1)", () => {
  const s = deriveStats(hero("fighter", {}), 1);
  const at = (p: PlayState) => applyPlay(s, playEffects(p, s.maxHp, s.speed));
  it("travel pace changes Perception, Survival and Stealth", () => {
    const plain = { armorPenalty: { untrained: false, stealth: false } };
    const mode = (p: PlayState, k: "perception" | "survival" | "stealth" | "arcana") => skillMode(k, plain, playEffects(p, MAX, 30));
    expect([mode(fresh({ pace: "fast" }), "perception"), mode(fresh({ pace: "fast" }), "stealth")]).toEqual(["disadvantage", "disadvantage"]);
    expect([mode(fresh({ pace: "normal" }), "perception"), mode(fresh({ pace: "normal" }), "stealth")]).toEqual([undefined, "disadvantage"]);
    expect([mode(fresh({ pace: "slow" }), "survival"), mode(fresh({ pace: "slow" }), "stealth")]).toEqual(["advantage", undefined]);
    // Poisoned and a slow pace cancel out.
    expect(mode(fresh({ pace: "slow", conditions: ["poisoned"] }), "perception")).toBeUndefined();
    expect(mode(fresh({ pace: "slow", conditions: ["poisoned"] }), "arcana")).toBe("disadvantage");
  });
  it("a new turn gives everything back and ends Dodge and a held spell", () => {
    const busy = { ...concentrate(fresh({ dodging: true, turn: { action: true, reaction: true, moved: 20 } }), READIED_SPELL) };
    expect(startTurn(busy)).toMatchObject({ turn: {}, dodging: undefined, concentration: undefined });
    expect(startTurn(concentrate(fresh(), "Bless", "bless")).concentration?.id).toBe("bless");
  });
  it("counts movement, Dash and standing up", () => {
    expect(movementLeft(fresh(), 30)).toBe(30);
    expect(movementLeft(fresh({ turn: { moved: 20, dash: true } }), 30)).toBe(40);
    expect(standUp(fresh({ conditions: ["prone"], turn: { moved: 10 } }), 35)).toMatchObject({ conditions: [], turn: { moved: 27 } });
    expect(standUp(fresh({ conditions: ["prone"] }), 30).turn).toBeUndefined();
  });
  it("stabilizing stops Death Saving Throws only at 0 HP", () => {
    expect(stabilize(fresh({ hp: 0, deathSaves: { successes: 1, failures: 2 } }))).toMatchObject({ stable: true, deathSaves: { successes: 0, failures: 0 } });
    expect(stabilize(fresh({ hp: 3 })).stable).toBe(false);
  });
  it("a changed Hit Point maximum lasts until a Long Rest, and 0 is death", () => {
    const drained = changeMaxHp(fresh({ hp: 18 }), -5, MAX);
    expect(drained).toMatchObject({ hp: 15, maxHpChange: -5 });
    expect(longRest(drained, 15)).toMatchObject({ hp: undefined, maxHpChange: undefined });
    expect(changeMaxHp(fresh(), 5, MAX).hp).toBe(MAX);
    expect(changeMaxHp(drained, 0, MAX)).toMatchObject({ hp: 15, maxHpChange: undefined });
    expect(changeMaxHp(fresh(), -MAX, MAX)).toMatchObject({ dead: true, hp: 0 });
    const shown = withMaxHp(s, fresh({ maxHpChange: -3 }));
    expect(shown.maxHp).toBe(s.maxHp - 3);
    expect(sumParts(shown.breakdown.maxHp)).toBe(shown.maxHp);
  });
  it("underwater: hampered weapons and Resistance to Fire", () => {
    const attack = (name: string, damage: string, range: string) => ({ name, kind: "weapon" as const, attack: 5, damage, range, properties: [], notes: [] });
    const armed = { ...s, attacks: [attack("Mace", "1d6 Bludgeoning", "5 ft"), attack("Rapier", "1d8 Piercing", "5 ft"), attack("Longbow", "1d8 Piercing", "150/600 ft"), attack("Spear", "1d6 Piercing", "5 ft or thrown 20/60 ft")] };
    const fx = playEffects(fresh({ underwater: true }), s.maxHp, s.speed);
    const [mace, rapier, bow, spear] = applyPlay(armed, fx).attacks.map((a) => a.notes);
    expect(mace).toEqual(["Underwater: Disadvantage."]);
    expect(rapier).toEqual([]);
    expect(bow).toEqual(["Underwater: Disadvantage, and an automatic miss beyond 150 ft."]);
    expect(spear[0]).toContain("when thrown");
    expect(applyPlay({ ...armed, movement: ["Swim Speed equal to your Speed (Salmon)"] }, fx).attacks[0].notes).toEqual([]);
    expect(defenseAgainst(at(fresh({ underwater: true })).defenses, "Fire")).toEqual(["resistance"]);
  });
  it("a Blowgun's fixed damage doesn't add Dexterity", () => {
    const gun = getWeapon("blowgun") ?? WEAPONS.find((w) => w.name === "Blowgun")!;
    const d = deriveStats(hero("fighter", {}), 1, { gold: 0, items: [{ id: gun.id, quantity: 1, equipped: true }] as never });
    expect(d.attacks.find((a) => a.name === "Blowgun")?.damage).toBe("1 Piercing");
  });
  it("the new fields can be saved", () => {
    const p = fresh({ maxHpChange: -4, pace: "slow", underwater: true, turn: { action: true, dash: true, moved: 15 } });
    expect(playStateSchema.parse(p)).toEqual(p);
  });
});

describe("rules reference", () => {
  it("covers every entry of the SRD glossary", () => {
    const srd = readFileSync("docs/srd/08-rules-glossary.md", "utf8");
    const has = (t: string) => GLOSSARY.some((g) => g.term.toLowerCase().includes(t.toLowerCase()));
    // Entries tagged in the text ("Dash [Action]"), then the untagged ones.
    const tagged = [...srd.matchAll(/^([A-Z][A-Za-z ’-]+) \[(Action|Area of Effect|Attitude|Condition|Hazard)\]$/gm)].map((m) => m[1]);
    expect(tagged.length).toBeGreaterThan(40);
    const untagged = [
      "Ability Check", "Ability Score and Modifier", "Advantage", "Adventure", "Alignment", "Ally", "Area of Effect", "Armor Class", "Armor Training", "Attack Roll", "Attitude",
      "Attunement", "Blindsight", "Bloodied", "Bonus Action", "Breaking Objects", "Bright Light", "Burrow Speed", "Campaign", "Cantrip", "Carrying Capacity", "Challenge Rating",
      "Climbing", "Concentration", "Cover", "Crawling", "Creature Type", "Critical Hit", "Curses", "D20 Test", "Damage Roll", "Damage Threshold", "Damage Types", "Darkness", "Darkvision",
      "Dead", "Death Saving Throw", "Difficult Terrain", "Difficulty Class", "Dim Light", "Disadvantage", "Encounter", "Enemy", "Experience Points", "Expertise", "Flying", "Grappling",
      "Hazard", "Healing", "Heavily Obscured", "Heroic Inspiration", "High Jump", "Hit Point Dice", "Hit Points", "Hover", "Illusions", "Immunity", "Improvised Weapons", "Initiative",
      "Knocking Out a Creature", "Lightly Obscured", "Long Jump", "Long Rest", "Magical Effect", "Monster", "NPC", "Object", "Occupied Space", "Opportunity Attacks", "Passive Perception",
      "Per Day", "Possession", "Proficiency", "Reach", "Reaction", "Resistance", "Ritual", "Round Down", "Saving Throw", "Shape-Shifting", "Short Rest", "Simultaneous Effects", "Size",
      "Skill", "Speed", "Spell", "Spell Attack", "Spellcasting Focus", "Stable", "Stat Block", "Surprise", "Swimming", "Target", "Telepathy", "Teleportation", "Temporary Hit Points",
      "Tremorsense", "Truesight", "Unarmed Strike", "Vulnerability", "Weapon", "Weapon Attack",
    ];
    expect([...tagged, ...untagged].filter((t) => !has(t))).toEqual([]);
  });
  it("search finds rules by name first, then by text", () => {
    expect(searchGlossary("cover")[0].term).toBe("Cover");
    expect(searchGlossary("20d6").map((g) => g.term)).toEqual(["Falling"]);
    expect(searchGlossary("zzz")).toEqual([]);
    expect(searchGlossary("", "Hazards").every((g) => g.group === "Hazards")).toBe(true);
  });
});
