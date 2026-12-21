// Druid levels 2–20 and subclasses, from the 2024 Player's Handbook (the user's copy), in our own words.
// Numbers per level (Wild Shape uses, cantrips, prepared spells) live in progression.ts.

import type { AlwaysPreparedGroup, ChoiceOption, ClassChoice, LevelFeature, Subclass } from "../classFeatures";
import { CREATURES, type Creature } from "../creatures";

export const DRUID_FEATURES: LevelFeature[] = [
  {
    level: 2,
    name: "Wild Shape",
    description:
      "Bonus Action: turn into a Beast form you know for hours equal to half your Druid level (leave early as a Bonus Action). Two uses (more at levels 6 and 17); regain one on a Short Rest, all on a Long Rest. You gain Temporary HP equal to your Druid level. You keep your HP, Hit Dice, Int/Wis/Cha, class features, languages, feats and proficiencies, but can't cast spells. Known forms: 4 (max CR 1/4, no Fly Speed) at level 2, 6 (CR 1/2) at 4, 8 (CR 1, Fly Speed allowed) at 8; swap one after a Long Rest.",
  },
  { level: 2, name: "Wild Companion", description: "Magic action: spend a spell slot or a Wild Shape use to cast Find Familiar without Material components. The familiar is Fey and vanishes at your next Long Rest." },
  { level: 3, name: "Druid Subclass", description: "You join a circle: Land, Moon, Sea or Stars, and gain each of its features at your Druid level or lower." },
  { level: 4, name: "Ability Score Improvement", description: "You gain the Ability Score Improvement feat or another feat you qualify for. Again at levels 8, 12 and 16." },
  {
    level: 5,
    name: "Wild Resurgence",
    description: "Once per turn, with no Wild Shape uses left, spend a spell slot to regain one (no action). You can also spend a Wild Shape use to gain a level 1 spell slot, once per Long Rest.",
  },
  {
    level: 7,
    name: "Elemental Fury",
    description: "Choose Potent Spellcasting (add your Wis modifier to Druid cantrip damage) or Primal Strike (once per turn, a weapon or Beast-form hit deals an extra 1d8 Cold, Fire, Lightning or Thunder).",
  },
  { level: 15, name: "Improved Elemental Fury", description: "Potent Spellcasting: Druid cantrips with a range of 10+ ft gain 300 ft of range. Primal Strike: the extra damage becomes 2d8." },
  { level: 18, name: "Beast Spells", description: "You can cast spells in Wild Shape, except ones with a costly or consumed Material component." },
  { level: 19, name: "Epic Boon", description: "You gain an Epic Boon feat or another feat you qualify for. Boon of Dimensional Travel is recommended." },
  {
    level: 20,
    name: "Archdruid",
    description:
      "Evergreen Wild Shape: when you roll Initiative with no Wild Shape uses, regain one. Nature Magician: once per Long Rest, turn Wild Shape uses into one spell slot (2 spell levels per use). Longevity: you age one year for every ten.",
  },
];

export const LANDS = ["arid", "polar", "temperate", "tropical"] as const;
export type Land = (typeof LANDS)[number];

/** Nature's Ward: the Resistance each land gives. */
export const LAND_RESISTANCE: Record<Land, string> = { arid: "Fire", polar: "Cold", temperate: "Lightning", tropical: "Poison" };

/** A form with a Fly Speed needs Druid level 8. */
export const flies = (c: Creature) => /\bFly\b/.test(c.speed);

/** Druid level a Beast form needs: CR 1/4 at 2, CR 1/2 at 4, CR 1 at 8 (Fly Speed only from 8). */
export function wildShapeLevel(c: Creature): number {
  const byCr = c.cr <= 0.25 ? 2 : c.cr <= 0.5 ? 4 : c.cr <= 1 ? 8 : Infinity;
  return flies(c) ? Math.max(8, byCr) : byCr;
}

/** Circle of the Moon: max CR is the Druid level ÷ 3 (rounded down) from level 3; Fly Speed still waits for 8. */
export function moonFormLevel(c: Creature): number {
  const byCr = c.cr <= 0.25 ? 2 : Math.max(3, 3 * Math.ceil(c.cr));
  return flies(c) ? Math.max(8, byCr) : byCr;
}

const crText = (c: Creature) => `CR ${c.crLabel}`;

/** Every Beast in the SRD, as Wild Shape forms. */
export const WILD_SHAPE_FORMS: ChoiceOption[] = CREATURES.filter((c) => c.type.startsWith("Beast"))
  .sort((a, b) => a.cr - b.cr || a.name.localeCompare(b.name))
  .map((c) => {
    const base = wildShapeLevel(c);
    const moon = moonFormLevel(c);
    return {
      id: c.id,
      name: c.name,
      description: `${crText(c)} · ${c.size} · AC ${c.ac}, HP ${c.hp} · ${c.speed}`,
      minLevel: Number.isFinite(base) ? base : 21,
      ...(moon < base ? { minLevelBySubclass: { moon } } : {}),
    };
  });

export const DRUID_CHOICES: ClassChoice[] = [
  {
    id: "wild-shape-forms",
    label: "Wild Shape forms",
    kind: "option",
    gains: { 2: 4, 4: 2, 8: 2 },
    options: WILD_SHAPE_FORMS,
    restChange: "longRest",
    restChangeOne: true,
    note: "Beast forms you know: max CR 1/4 and no Fly Speed at level 2, CR 1/2 at 4, CR 1 with Fly Speed at 8 (Circle of the Moon: CR up to your Druid level ÷ 3). Replace one after a Long Rest.",
  },
  {
    id: "elemental-fury",
    label: "Elemental Fury",
    kind: "option",
    gains: { 7: 1 },
    options: [
      { id: "potent-spellcasting", name: "Potent Spellcasting", description: "Add your Wisdom modifier to the damage of your Druid cantrips. From level 15, ranged ones gain 300 ft of range." },
      { id: "primal-strike", name: "Primal Strike", description: "Once per turn, a weapon or Beast-form hit deals an extra 1d8 Cold, Fire, Lightning or Thunder (2d8 from level 15)." },
    ],
  },
  {
    id: "land-type",
    label: "Land",
    kind: "option",
    gains: { 3: 1 },
    subclass: "land",
    restChange: "longRest",
    note: "Your circle spells and Nature's Ward come from this land. You can choose again after every Long Rest.",
    options: [
      { id: "arid", name: "Arid", description: "Blur, Burning Hands, Fire Bolt; then Fireball, Blight, Wall of Stone. Nature's Ward: Fire." },
      { id: "polar", name: "Polar", description: "Fog Cloud, Hold Person, Ray of Frost; then Sleet Storm, Ice Storm, Cone of Cold. Nature's Ward: Cold." },
      { id: "temperate", name: "Temperate", description: "Misty Step, Shocking Grasp, Sleep; then Lightning Bolt, Freedom of Movement, Tree Stride. Nature's Ward: Lightning." },
      { id: "tropical", name: "Tropical", description: "Acid Splash, Ray of Sickness, Web; then Stinking Cloud, Polymorph, Insect Plague. Nature's Ward: Poison." },
    ],
  },
];

const circle = (l3: string[], l5: string[], l7: string[], l9: string[]): AlwaysPreparedGroup[] => [
  { level: 3, spells: l3 },
  { level: 5, spells: l5 },
  { level: 7, spells: l7 },
  { level: 9, spells: l9 },
];

const LAND_SPELLS: Record<Land, AlwaysPreparedGroup[]> = {
  arid: circle(["blur", "burning-hands", "fire-bolt"], ["fireball"], ["blight"], ["wall-of-stone"]),
  polar: circle(["fog-cloud", "hold-person", "ray-of-frost"], ["sleet-storm"], ["ice-storm"], ["cone-of-cold"]),
  temperate: circle(["misty-step", "shocking-grasp", "sleep"], ["lightning-bolt"], ["freedom-of-movement"], ["tree-stride"]),
  tropical: circle(["acid-splash", "ray-of-sickness", "web"], ["stinking-cloud"], ["polymorph"], ["insect-plague"]),
};

export const DRUID_SUBCLASSES: Subclass[] = [
  {
    id: "land",
    classId: "druid",
    name: "Circle of the Land",
    description: "Celebrate your connection to the natural world; keep ancient knowledge and rites.",
    choiceSpells: { choice: "land-type", spells: LAND_SPELLS },
    features: [
      { level: 3, name: "Circle of the Land Spells", description: "After each Long Rest, choose arid, polar, temperate or tropical land. You have that land's spells for your Druid level and lower prepared." },
      {
        level: 3,
        name: "Land's Aid",
        description: "Magic action, one Wild Shape use: creatures of your choice in a 10-ft-radius Sphere within 60 ft make a Con save, taking 2d6 Necrotic (half on a success), and one creature there regains 2d6 HP. 3d6 at level 10, 4d6 at 14.",
      },
      {
        level: 6,
        name: "Natural Recovery",
        description: "Once per Long Rest, cast a level 1+ circle spell you have prepared without a slot. Also once per Long Rest, after a Short Rest, recover spell slots totaling up to half your Druid level (rounded up), none of level 6+.",
      },
      { level: 10, name: "Nature's Ward", description: "Immunity to the Poisoned condition, and Resistance to your land's damage type: arid Fire, polar Cold, temperate Lightning, tropical Poison." },
      {
        level: 14,
        name: "Nature's Sanctuary",
        description: "Magic action, one Wild Shape use: spectral trees fill a 15-ft Cube within 120 ft for 1 minute. You and allies there have Half Cover and your Nature's Ward Resistance. Move it 60 ft as a Bonus Action.",
      },
    ],
  },
  {
    id: "moon",
    classId: "druid",
    name: "Circle of the Moon",
    description: "Adopt animal forms to guard the wilds, drawing on lunar magic.",
    alwaysPrepared: circle(["cure-wounds", "moonbeam", "starry-wisp"], ["conjure-animals"], ["fount-of-moonlight"], ["mass-cure-wounds"]),
    features: [
      {
        level: 3,
        name: "Circle Forms",
        description: "In Wild Shape: the form's max CR is your Druid level ÷ 3 (rounded down), your AC is 13 + your Wis modifier if that's higher, and you gain Temporary HP equal to three times your Druid level.",
      },
      { level: 3, name: "Circle of the Moon Spells", description: "Your circle spells are always prepared from Druid levels 3, 5, 7 and 9, and you can cast them in Wild Shape." },
      { level: 6, name: "Improved Circle Forms", description: "In Wild Shape, your attacks can deal Radiant instead of their normal type, and you add your Wis modifier to Constitution saves." },
      {
        level: 10,
        name: "Moonlight Step",
        description: "Bonus Action: teleport up to 30 ft to a space you can see, with Advantage on your next attack this turn. Uses equal to your Wis modifier (min 1) per Long Rest; restore one by spending a level 2+ slot.",
      },
      { level: 14, name: "Lunar Form", description: "Once per turn, a Wild Shape attack deals an extra 2d10 Radiant. Moonlight Step can also teleport a willing creature within 10 ft of you to near your destination." },
    ],
  },
  {
    id: "sea",
    classId: "druid",
    name: "Circle of the Sea",
    description: "Become one with tides and storms.",
    alwaysPrepared: circle(["fog-cloud", "gust-of-wind", "ray-of-frost", "shatter", "thunderwave"], ["lightning-bolt", "water-breathing"], ["control-water", "ice-storm"], ["conjure-elemental", "hold-monster"]),
    features: [
      { level: 3, name: "Circle of the Sea Spells", description: "Your circle spells are always prepared from Druid levels 3, 5, 7 and 9." },
      {
        level: 3,
        name: "Wrath of the Sea",
        description:
          "Bonus Action, one Wild Shape use: a 5-ft Emanation of ocean spray surrounds you for 10 minutes. When it appears and as a Bonus Action later, a creature in it makes a Con save or takes Cold damage (d6s equal to your Wis modifier, min 1) and, if Large or smaller, is pushed 15 ft.",
      },
      { level: 6, name: "Aquatic Affinity", description: "Your Wrath of the Sea Emanation grows to 10 ft, and you gain a Swim Speed equal to your Speed." },
      { level: 10, name: "Stormborn", description: "While Wrath of the Sea is active, you have a Fly Speed equal to your Speed and Resistance to Cold, Lightning and Thunder damage." },
      { level: 14, name: "Oceanic Gift", description: "You can manifest Wrath of the Sea around a willing creature within 60 ft instead (it uses your DC and Wis), or around both of you by spending two Wild Shape uses." },
    ],
  },
  {
    id: "stars",
    classId: "druid",
    name: "Circle of the Stars",
    description: "Harness secrets hidden in the constellations.",
    alwaysPrepared: [{ level: 3, spells: ["guidance", "guiding-bolt"] }],
    features: [
      {
        level: 3,
        name: "Star Map",
        description: "A Tiny star chart that's a Spellcasting Focus. While holding it, Guidance and Guiding Bolt are prepared, and you can cast Guiding Bolt without a slot a number of times equal to your Wis modifier (min 1) per Long Rest. Replace a lost map with a 1-hour ceremony during a rest.",
      },
      {
        level: 3,
        name: "Starry Form",
        description:
          "Bonus Action, one Wild Shape use: become luminous for 10 minutes (10-ft Bright Light) with a constellation. Archer: as a Bonus Action, a ranged spell attack within 60 ft for 1d8 + Wis Radiant. Chalice: when a slot spell heals, you or a creature within 30 ft regains 1d8 + Wis. Dragon: treat a 9 or lower as a 10 on Int or Wis checks and Concentration saves.",
      },
      {
        level: 6,
        name: "Cosmic Omen",
        description: "After a Long Rest, roll a die. Even (Weal): as a Reaction, add 1d6 to a D20 Test by a creature you can see within 30 ft. Odd (Woe): subtract 1d6. Uses equal to your Wis modifier (min 1) per Long Rest.",
      },
      { level: 10, name: "Twinkling Constellations", description: "Archer and Chalice deal 2d8; Dragon gives a 20-ft Fly Speed with hover. You can change constellation at the start of each turn." },
      { level: 14, name: "Full of Stars", description: "In Starry Form, you have Resistance to Bludgeoning, Piercing and Slashing damage." },
    ],
  },
];
