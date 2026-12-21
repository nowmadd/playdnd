// Guard: every class and subclass feature has a line, number or note of its own at level 20, not only its
// text on the Features tab. A new feature must show up on the sheet or be listed here with where it goes.

import { describe, expect, it } from "vitest";
import { CLASSES, CLASS_FEATURES, subclassesFor } from "../rules";
import { effectiveInput, type LevelUp } from "./advancement";
import { choicesAt } from "./levelUp";
import { deriveStats } from "./rules";
import { hero } from "./testing";

/** Shown by another part of the sheet or made while leveling up: spells, picks, proficiencies, scores. */
const ELSEWHERE = [
  /Spellcasting$/, /Spells$/, /Subclass$/, /Savant$/, /^Ability Score Improvement$/, /^Epic Boon$/, /^Expertise$/, /Fighting Style$/, /^Weapon Mastery$/,
  /^(Divine|Primal) Order$/, /^Druidic$/, /^Thieves' Cant$/, /^Deft Explorer$/, /^Scholar$/, /^Primal Champion$/, /^Body and Mind$/,
  /^Magical (Secrets|Discoveries)$/, /^Bonus Proficiencies$/, /^Martial Training$/, /^Student of War$/, /^Implements of Mercy$/, /^Assassin's Tools$/,
  /^Eldritch Invocations$/, /^Mystic Arcanum$/, /^Spell Mastery$/, /^Signature Spells$/,
];

/** Features whose line has another name: the text the sheet must show. */
const SHOWN_AS: Record<string, string> = {
  "Aspect of the Wilds": "\"darkvision\":180", // the first option, Owl: +60 ft on a Dwarf's 120 ft
  "Defensive Tactics": "Escape the Horde|Multiattack Defense",
  "Feral Instinct": "initiativeAdvantage\":true",
  "Improved Brutal Strike": "Staggering Blow",
  "Font of Inspiration": "spend a spell slot for one use",
  "Blessed Strikes": "Divine Strike|Potent Spellcasting",
  "Improved Blessed Strikes": "Divine Strike|Potent Spellcasting",
  "Improved Warding Flare": "Temporary HP",
  "Trickster's Transposition": "swap places with it",
  "Improved Duplicity": "allies have Advantage",
  "Greater Divine Intervention": "or Wish",
  "Elemental Fury": "Primal Strike|Potent Spellcasting",
  "Improved Elemental Fury": "Primal Strike|Improved Elemental Fury",
  "Archdruid": "Evergreen Wild Shape",
  "Oceanic Gift": "can surround a",
  "Two Extra Attacks": "attacksPerAction\":4",
  "Three Extra Attacks": "attacksPerAction\":4",
  "Combat Superiority": "Superiority Dice",
  "Improved Combat Superiority": "1?d12",
  "Ultimate Combat Superiority": "6d12",
  "Improved Critical": "Critical Hit on",
  "Superior Critical": "Critical Hit on 18–20",
  "Improved War Magic": "two attacks with a level 1–2 Wizard spell",
  "Psionic Power": "Psionic Energy Dice",
  "Telekinetic Adept": "Psi-Powered Leap",
  "Monk's Focus": "Focus Points",
  "Heightened Focus": "\\(3 strikes\\)",
  "Deflect Energy": "reduce any attack damage",
  "Physician's Touch": "can end Blinded",
  "Improved Shadow Step": "1 Focus Point to ignore the light",
  "Stride of the Elements": "Fly and Swim Speed equal to your Speed while Elemental Attunement",
  "Elemental Epitome": "Elemental Attunement",
  "Restoring Touch": "5 points each to end Blinded",
  "Aura Expansion": "30-ft Emanation",
  "Relentless Hunter": "damage can't break its Concentration",
  "Precise Hunter": "Advantage on attacks against the marked",
  "Feral Senses": "Blindsight 30 ft",
  "Foe Slayer": "1d10\\)",
  "Primal Companion": "Beast's Strike",
  "Bestial Fury": "twice when",
  "Iron Mind": "\"wis\":\\{\"mod\":\\d+,\"proficient\":true",
  "Stalker's Flurry": "Sudden Strike",
  "Improved Cunning Strike": "up to two effects",
  "Devious Strikes": "Knock Out",
  "Slippery Mind": "\"cha\":\\{\"mod\":\\d+,\"proficient\":true",
  "Psychic Blades": "Psychic Blade",
  "Soul Blades": "Homing Strikes",
  "Supreme Sneak": "Stealth Attack",
  "Font of Magic": "Sorcery Points",
  "Sorcery Incarnate": "two Metamagic options per spell",
  "Arcane Apotheosis": "Innate Sorcery.*; one",
  "Controlled Chaos": "roll twice, use either",
  "Misty Escape": "Reaction when damaged",
  "Eldritch Master": "regain all Pact Magic slots",
  "Greater Portent": "3 d20s",
  "Phantasmal Creatures": "Phantasmal Summon Beast",
};

/** Level-ups to 20 with the first option of every "pick one" choice, so features that ask for a pick show. */
function levelsTo20(classId: string, sub: string): LevelUp[] {
  return Array.from({ length: 19 }, (_, i) => {
    const level = i + 2;
    const picks: Record<string, string[]> = {};
    for (const { def, count } of choicesAt(classId, level, level >= 3 ? sub : undefined)) {
      if (def.kind === "option") picks[def.id] = (def.options ?? []).filter((o) => (o.minLevel ?? 1) <= level).slice(0, count).map((o) => o.id);
    }
    return { classId, ...(level === 3 ? { subclass: sub } : {}), picks };
  });
}

describe("every feature is on the sheet", () => {
  for (const cls of CLASSES) {
    for (const sub of subclassesFor(cls.id)) {
      it(`${cls.name}: ${sub.name}`, () => {
        const even = { str: 14, dex: 14, con: 14, int: 14, wis: 14, cha: 14 };
        // A damaging cantrip, for the features that only change cantrips.
        const spells = { cantrips: ["fire-bolt"], prepared: [] };
        const s = deriveStats(effectiveInput(hero(cls.id, { baseScores: even, spells }), levelsTo20(cls.id, sub.id)), 20);
        const sheet = JSON.stringify(s);
        const names = [...cls.features, ...CLASS_FEATURES[cls.id], ...sub.features].map((f) => f.name);
        const missing = names.filter((n) => {
          if (ELSEWHERE.some((r) => r.test(n))) return false;
          if (n === "Extra Attack") return !/"attacksPerAction":[234]/.test(sheet);
          return !(sheet.toLowerCase().includes(n.toLowerCase()) || (SHOWN_AS[n] && new RegExp(SHOWN_AS[n], "i").test(sheet)));
        });
        expect(missing).toEqual([]);
      });
    }
  }
});
