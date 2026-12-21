// Sorcerer levels 2–20 and subclasses, from the 2024 Player's Handbook (the user's copy), in our own words.
// Numbers per level (Sorcery Points, cantrips, prepared spells) live in progression.ts.

import type { AlwaysPreparedGroup, ClassChoice, LevelFeature, Subclass } from "../classFeatures";

export const SORCERER_FEATURES: LevelFeature[] = [
  {
    level: 2,
    name: "Font of Magic",
    description:
      "Sorcery Points (2 at level 2, equal to your Sorcerer level after), regained on a Long Rest. Turn a spell slot into Sorcery Points equal to its level (no action), or as a Bonus Action spend points to create a slot of level 5 or lower: level 1 for 2 points, 2 for 3 (Sorcerer level 3+), 3 for 5 (5+), 4 for 6 (7+), 5 for 7 (9+). Created slots vanish on a Long Rest.",
  },
  { level: 2, name: "Metamagic", description: "Two Metamagic options (two more at levels 10 and 17), each costing Sorcery Points; one option per spell unless an option says otherwise. Whenever you gain a Sorcerer level, you can replace one." },
  { level: 3, name: "Sorcerer Subclass", description: "You choose an origin: Aberrant, Clockwork, Draconic or Wild Magic Sorcery, and gain each of its features at your Sorcerer level or lower." },
  { level: 4, name: "Ability Score Improvement", description: "You gain the Ability Score Improvement feat or another feat you qualify for. Again at levels 8, 12 and 16." },
  { level: 5, name: "Sorcerous Restoration", description: "When you finish a Short Rest, regain Sorcery Points up to half your Sorcerer level (round down). Once per Long Rest." },
  { level: 7, name: "Sorcery Incarnate", description: "With no Innate Sorcery uses left, spend 2 Sorcery Points to activate it. While it's active, you can use up to two Metamagic options on each spell." },
  { level: 19, name: "Epic Boon", description: "You gain an Epic Boon feat or another feat you qualify for. Boon of Dimensional Travel is recommended." },
  { level: 20, name: "Arcane Apotheosis", description: "While Innate Sorcery is active, one Metamagic option on each of your turns costs no Sorcery Points." },
];

export const METAMAGIC = [
  { id: "careful", name: "Careful Spell", description: "1 point: up to your Charisma modifier (min one) creatures automatically succeed on the spell's save, taking no damage instead of half." },
  { id: "distant", name: "Distant Spell", description: "1 point: double a range of 5 ft or more, or make a Touch range 30 ft." },
  { id: "empowered", name: "Empowered Spell", description: "1 point: reroll up to your Charisma modifier (min one) damage dice. Works alongside another option." },
  { id: "extended", name: "Extended Spell", description: "1 point: double a duration of 1 minute or more (max 24 hours); Advantage on saves to keep Concentration on it." },
  { id: "heightened", name: "Heightened Spell", description: "2 points: one target has Disadvantage on saves against the spell." },
  { id: "quickened", name: "Quickened Spell", description: "2 points: an action spell becomes a Bonus Action. Not if you've cast a level 1+ spell this turn, and no level 1+ spell after it." },
  { id: "seeking", name: "Seeking Spell", description: "1 point: reroll a missed spell attack's d20. Works alongside another option." },
  { id: "subtle", name: "Subtle Spell", description: "1 point: no Verbal, Somatic or Material components (except consumed or costly Materials)." },
  { id: "transmuted", name: "Transmuted Spell", description: "1 point: change Acid, Cold, Fire, Lightning, Poison or Thunder damage to another of those types." },
  { id: "twinned", name: "Twinned Spell", description: "1 point: raise the spell's effective level by 1 when a higher slot would let it target another creature." },
];

export const DRAGON_ELEMENTS = [
  { id: "Acid", name: "Acid", description: "Resistance to Acid; add Charisma to one damage roll of your Acid spells." },
  { id: "Cold", name: "Cold", description: "Resistance to Cold; add Charisma to one damage roll of your Cold spells." },
  { id: "Fire", name: "Fire", description: "Resistance to Fire; add Charisma to one damage roll of your Fire spells." },
  { id: "Lightning", name: "Lightning", description: "Resistance to Lightning; add Charisma to one damage roll of your Lightning spells." },
  { id: "Poison", name: "Poison", description: "Resistance to Poison; add Charisma to one damage roll of your Poison spells." },
];

const MANIFESTATIONS = [
  { id: "cogwheels", name: "Spectral cogwheels", description: "Ghostly cogwheels turn behind you." },
  { id: "clock-eyes", name: "Clock hands", description: "Clock hands spin in your eyes." },
  { id: "brass", name: "Brassy sheen", description: "Your skin glows like polished brass." },
  { id: "equations", name: "Floating equations", description: "Equations and geometric shapes overlay your body." },
  { id: "clockwork-focus", name: "Clockwork focus", description: "Your Spellcasting Focus briefly becomes a Tiny clockwork mechanism." },
  { id: "ticking", name: "Ticking gears", description: "You and those your magic affects hear ticking gears or a ringing clock." },
];

export const SORCERER_CHOICES: ClassChoice[] = [
  { id: "metamagic", label: "Metamagic", kind: "option", gains: { 2: 2, 10: 2, 17: 2 }, replaceOnLevelUp: true, options: METAMAGIC, note: "Whenever you gain a Sorcerer level, you can replace one option you know." },
  { id: "elemental-affinity", label: "Elemental Affinity", kind: "option", subclass: "draconic", gains: { 6: 1 }, options: DRAGON_ELEMENTS, note: "A damage type tied to dragons." },
  { id: "manifestation-of-order", label: "Manifestation of Order", kind: "option", subclass: "clockwork", gains: { 3: 1 }, options: MANIFESTATIONS, note: "How order shows while you cast Sorcerer spells." },
];

/** Origin spells at Sorcerer levels 3, 5, 7 and 9. */
const origin = (...tiers: string[][]): AlwaysPreparedGroup[] => [3, 5, 7, 9].map((level, i) => ({ level, spells: tiers[i] }));

export const SORCERER_SUBCLASSES: Subclass[] = [
  {
    id: "aberrant",
    classId: "sorcerer",
    name: "Aberrant Sorcery",
    description: "Wield unnatural psionic power from an alien influence on your mind.",
    alwaysPrepared: origin(
      ["arms-of-hadar", "calm-emotions", "detect-thoughts", "dissonant-whispers", "mind-sliver"],
      ["hunger-of-hadar", "sending"],
      ["black-tentacles", "summon-aberration"],
      ["telepathic-bond", "telekinesis"],
    ),
    features: [
      { level: 3, name: "Psionic Spells", description: "Arms of Hadar, Calm Emotions, Detect Thoughts, Dissonant Whispers and Mind Sliver at 3; Hunger of Hadar and Sending at 5; Evard's Black Tentacles and Summon Aberration at 7; Rary's Telepathic Bond and Telekinesis at 9. Always prepared." },
      { level: 3, name: "Telepathic Speech", description: "Bonus Action: telepathy with a creature within 30 ft, out to your Charisma modifier in miles (min 1), for minutes equal to your Sorcerer level. You must share a language." },
      { level: 6, name: "Psionic Sorcery", description: "Cast a level 1+ Psionic spell with Sorcery Points equal to its level instead of a slot; then it needs no Verbal or Somatic components, and no Material components unless consumed or costly." },
      { level: 6, name: "Psychic Defenses", description: "Resistance to Psychic damage, and Advantage on saves to avoid or end Charmed or Frightened." },
      { level: 14, name: "Revelation in Flesh", description: "Bonus Action, 1+ Sorcery Points, 10 minutes, one benefit per point: Swim Speed twice your Speed and water breathing; Fly Speed equal to your Speed (hover); see Invisible creatures within 60 ft; squeeze through 1-inch gaps and escape grapples for 5 ft of movement." },
      { level: 18, name: "Warping Implosion", description: "Magic action: teleport 120 ft; creatures within 30 ft of where you were make a Strength save or take 3d10 Force and are pulled toward that space (half on a success). Once per Long Rest, or spend 5 Sorcery Points." },
    ],
  },
  {
    id: "clockwork",
    classId: "sorcerer",
    name: "Clockwork Sorcery",
    description: "Channel the cosmic force of order from Mechanus.",
    alwaysPrepared: origin(
      ["aid", "alarm", "lesser-restoration", "protection-from-evil-and-good"],
      ["dispel-magic", "protection-from-energy"],
      ["freedom-of-movement", "summon-construct"],
      ["greater-restoration", "wall-of-force"],
    ),
    features: [
      { level: 3, name: "Clockwork Spells", description: "Aid, Alarm, Lesser Restoration and Protection from Evil and Good at 3; Dispel Magic and Protection from Energy at 5; Freedom of Movement and Summon Construct at 7; Greater Restoration and Wall of Force at 9. Always prepared. You also choose a Manifestation of Order." },
      { level: 3, name: "Restore Balance", description: "Reaction when a creature within 60 ft is about to roll a d20 with Advantage or Disadvantage: it rolls without either. Uses equal to your Charisma modifier (min once) per Long Rest." },
      { level: 6, name: "Bastion of Law", description: "Magic action, 1–5 Sorcery Points: you or a creature within 30 ft gains that many d8s; when it takes damage it can roll some to reduce the damage. Lasts until a Long Rest or you use this again." },
      { level: 14, name: "Trance of Order", description: "Bonus Action, 1 minute: attacks against you can't have Advantage, and a d20 roll of 9 or lower on your D20 Tests counts as 10. Once per Long Rest, or spend 5 Sorcery Points." },
      { level: 18, name: "Clockwork Cavalcade", description: "Magic action, 30-ft Cube: restore up to 100 HP shared among creatures, repair objects, and end spells of level 6 or lower on creatures and objects you choose. Once per Long Rest, or spend 7 Sorcery Points." },
    ],
  },
  {
    id: "draconic",
    classId: "sorcerer",
    name: "Draconic Sorcery",
    description: "Breathe the magic of dragons, a gift from a dragon or its hoard.",
    alwaysPrepared: origin(["alter-self", "chromatic-orb", "command", "dragons-breath"], ["fear", "fly"], ["arcane-eye", "charm-monster"], ["legend-lore", "summon-dragon"]),
    features: [
      { level: 3, name: "Draconic Resilience", description: "Your HP maximum increases by 1 per Sorcerer level. Without armor, your base AC is 10 + your Dex and Cha modifiers." },
      { level: 3, name: "Draconic Spells", description: "Alter Self, Chromatic Orb, Command and Dragon's Breath at 3; Fear and Fly at 5; Arcane Eye and Charm Monster at 7; Legend Lore and Summon Dragon at 9. Always prepared." },
      { level: 6, name: "Elemental Affinity", description: "Choose Acid, Cold, Fire, Lightning or Poison: Resistance to it, and add your Charisma modifier to one damage roll of a spell dealing that type." },
      { level: 14, name: "Dragon Wings", description: "Bonus Action: Fly Speed 60 ft for 1 hour. Once per Long Rest, or spend 3 Sorcery Points." },
      { level: 18, name: "Dragon Companion", description: "Summon Dragon needs no Material component, can drop Concentration (lasting 1 minute instead), and once per Long Rest needs no slot." },
    ],
  },
  {
    id: "wild-magic",
    classId: "sorcerer",
    name: "Wild Magic Sorcery",
    description: "Unleash chaotic magic from the forces that underlie creation.",
    features: [
      { level: 3, name: "Wild Magic Surge", description: "Once per turn, right after casting a Sorcerer spell with a slot, you can roll a d20; on a 20, roll on the Wild Magic Surge table. A surge spell can't be changed by Metamagic." },
      { level: 3, name: "Tides of Chaos", description: "Give yourself Advantage on one D20 Test before rolling. It comes back when you cast a Sorcerer spell with a slot (which then triggers an automatic surge roll) or finish a Long Rest." },
      { level: 6, name: "Bend Luck", description: "Reaction right after another creature rolls a d20 for a D20 Test: spend 1 Sorcery Point and add or subtract 1d4." },
      { level: 14, name: "Controlled Chaos", description: "When you roll on the Wild Magic Surge table, roll twice and use either result." },
      { level: 18, name: "Tamed Surge", description: "Right after casting a Sorcerer spell with a slot, pick any surge effect except the last row instead of rolling. Once per Long Rest." },
    ],
  },
];
