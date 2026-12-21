// Warlock levels 2–20 and subclasses, from the 2024 Player's Handbook (the user's copy), in our own words.
// Numbers per level (Invocations, cantrips, prepared spells, Pact Magic slots) live in progression.ts.

import type { AlwaysPreparedGroup, ChoiceOption, ClassChoice, LevelFeature, Subclass } from "../classFeatures";
import type { SpellListName } from "../types";

export const WARLOCK_FEATURES: LevelFeature[] = [
  { level: 2, name: "Magical Cunning", description: "A 1-minute rite regains expended Pact Magic slots, up to half your maximum (round up). Once per Long Rest." },
  { level: 3, name: "Warlock Subclass", description: "You choose a patron: Archfey, Celestial, Fiend or Great Old One, and gain each of its features at your Warlock level or lower." },
  { level: 4, name: "Ability Score Improvement", description: "You gain the Ability Score Improvement feat or another feat you qualify for. Again at levels 8, 12 and 16." },
  { level: 9, name: "Contact Patron", description: "Contact Other Plane is always prepared. Once per Long Rest, cast it without a slot to reach your patron, automatically succeeding on its save." },
  { level: 11, name: "Mystic Arcanum", description: "Choose a level 6 Warlock spell to cast once per Long Rest without a slot; a level 7 spell at 13, level 8 at 15 and level 9 at 17. Whenever you gain a Warlock level, you can replace one with another of the same level." },
  { level: 19, name: "Epic Boon", description: "You gain an Epic Boon feat or another feat you qualify for. Boon of Fate is recommended." },
  { level: 20, name: "Eldritch Master", description: "Magical Cunning regains all your expended Pact Magic slots." },
];

/**
 * Cantrips that deal damage, with the traits some Invocations need. After the Warlock list come the ones
 * a Warlock can have another way: Sacred Flame (Celestial) and the Book of Shadows (any class's cantrips).
 * `range10`: a range of 10 ft or more (Produce Flame and Word of Radiance have a range of Self).
 */
const DAMAGE_CANTRIPS = [
  { id: "chill-touch", name: "Chill Touch", attackRoll: true, range10: false },
  { id: "eldritch-blast", name: "Eldritch Blast", attackRoll: true, range10: true },
  { id: "mind-sliver", name: "Mind Sliver", attackRoll: false, range10: true },
  { id: "poison-spray", name: "Poison Spray", attackRoll: true, range10: true },
  { id: "thunderclap", name: "Thunderclap", attackRoll: false, range10: false },
  { id: "toll-the-dead", name: "Toll the Dead", attackRoll: false, range10: true },
  { id: "acid-splash", name: "Acid Splash", attackRoll: false, range10: true },
  { id: "fire-bolt", name: "Fire Bolt", attackRoll: true, range10: true },
  { id: "produce-flame", name: "Produce Flame", attackRoll: true, range10: false },
  { id: "ray-of-frost", name: "Ray of Frost", attackRoll: true, range10: true },
  { id: "sacred-flame", name: "Sacred Flame", attackRoll: false, range10: true },
  { id: "shocking-grasp", name: "Shocking Grasp", attackRoll: true, range10: false },
  { id: "sorcerous-burst", name: "Sorcerous Burst", attackRoll: true, range10: true },
  { id: "starry-wisp", name: "Starry Wisp", attackRoll: true, range10: true },
  { id: "thorn-whip", name: "Thorn Whip", attackRoll: true, range10: true },
  { id: "vicious-mockery", name: "Vicious Mockery", attackRoll: false, range10: true },
  { id: "word-of-radiance", name: "Word of Radiance", attackRoll: false, range10: false },
];

/**
 * Origin feats Lessons of the First Ones can give. Crafter, Magic Initiate, Musician and Skilled ask for
 * their own picks (tools, spells, skills) on the level-up page; see LevelUp.lessons.
 */
const LESSON_FEATS = [
  { id: "alert", name: "Alert" },
  { id: "crafter", name: "Crafter" },
  { id: "healer", name: "Healer" },
  { id: "lucky", name: "Lucky" },
  { id: "magic-initiate", name: "Magic Initiate" },
  { id: "musician", name: "Musician" },
  { id: "savage-attacker", name: "Savage Attacker" },
  { id: "skilled", name: "Skilled" },
  { id: "tavern-brawler", name: "Tavern Brawler" },
  { id: "tough", name: "Tough" },
];

/** Lessons feats whose own choices must be made when the Invocation is taken. */
export const LESSON_FEATS_WITH_PICKS = ["crafter", "magic-initiate", "musician", "skilled"];

/** A spell an Invocation lets you cast without a slot, for the sheet. */
export const INVOCATION_SPELLS: Record<string, { spell: string; note: string }> = {
  "armor-of-shadows": { spell: "mage-armor", note: "on yourself, no slot" },
  "ascendant-step": { spell: "levitate", note: "on yourself, no slot" },
  "fiendish-vigor": { spell: "false-life", note: "on yourself, no slot; maximum Temporary HP" },
  "gift-of-the-depths": { spell: "water-breathing", note: "once per Long Rest without a slot" },
  "mask-of-many-faces": { spell: "disguise-self", note: "no slot" },
  "master-of-myriad-forms": { spell: "alter-self", note: "no slot" },
  "misty-visions": { spell: "silent-image", note: "no slot" },
  "one-with-shadows": { spell: "invisibility", note: "on yourself in Dim Light or Darkness, no slot" },
  "otherworldly-leap": { spell: "jump", note: "on yourself, no slot" },
  "pact-of-the-chain": { spell: "find-familiar", note: "as a Magic action, no slot; special forms allowed" },
  "visions-of-distant-realms": { spell: "arcane-eye", note: "no slot" },
  "whispers-of-the-grave": { spell: "speak-with-dead", note: "no slot" },
};

const inv = (id: string, name: string, description: string, extra: Partial<ChoiceOption> = {}): ChoiceOption => ({ id, name, description, ...extra });

export const WARLOCK_INVOCATIONS: ChoiceOption[] = [
  ...DAMAGE_CANTRIPS.map((c) => inv(`agonizing-blast:${c.id}`, `Agonizing Blast (${c.name})`, `Add your Charisma modifier to ${c.name}'s damage rolls.`, { minLevel: 2, needsCantrip: c.id })),
  inv("armor-of-shadows", "Armor of Shadows", "Cast Mage Armor on yourself without a spell slot."),
  inv("ascendant-step", "Ascendant Step", "Cast Levitate on yourself without a spell slot.", { minLevel: 5 }),
  inv("devils-sight", "Devil's Sight", "See normally in Dim Light and Darkness, magical or not, within 120 ft.", { minLevel: 2 }),
  inv("devouring-blade", "Devouring Blade", "Thirsting Blade gives two extra attacks instead of one.", { minLevel: 12, requires: "thirsting-blade" }),
  inv("eldritch-mind", "Eldritch Mind", "Advantage on Constitution saves to maintain Concentration."),
  inv("eldritch-smite", "Eldritch Smite", "Once per turn on a pact weapon hit, spend a Pact Magic slot: +1d8 Force plus 1d8 per slot level, and you can knock a Huge or smaller target Prone.", { minLevel: 5, requires: "pact-of-the-blade" }),
  ...DAMAGE_CANTRIPS.filter((c) => c.range10).map((c) => inv(`eldritch-spear:${c.id}`, `Eldritch Spear (${c.name})`, `${c.name}'s range increases by 30 ft per Warlock level.`, { minLevel: 2, needsCantrip: c.id })),
  inv("fiendish-vigor", "Fiendish Vigor", "Cast False Life on yourself without a slot, taking the maximum Temporary HP.", { minLevel: 2 }),
  inv("gaze-of-two-minds", "Gaze of Two Minds", "Bonus Action: touch a willing creature and perceive through its senses until the end of your next turn (renewable each turn); cast spells from its space within 60 ft.", { minLevel: 5 }),
  inv("gift-of-the-depths", "Gift of the Depths", "Breathe underwater and gain a Swim Speed equal to your Speed; cast Water Breathing once per Long Rest without a slot.", { minLevel: 5 }),
  inv("gift-of-the-protectors", "Gift of the Protectors", "Up to your Charisma modifier (min one) creatures write their names in your Book of Shadows; the first of them reduced to 0 HP drops to 1 HP instead, once per Long Rest.", { minLevel: 9, requires: "pact-of-the-tome" }),
  inv("investment-of-the-chain-master", "Investment of the Chain Master", "Your familiar gains a 40-ft Fly or Swim Speed, attacks on your Bonus Action command, can deal Necrotic or Radiant damage, uses your spell save DC, and can gain Resistance through your Reaction.", { minLevel: 5, requires: "pact-of-the-chain" }),
  ...LESSON_FEATS.map((f) => inv(`lessons:${f.id}`, `Lessons of the First Ones (${f.name})`, `You gain the ${f.name} Origin feat.`, { minLevel: 2 })),
  inv("lifedrinker", "Lifedrinker", "Once per turn on a pact weapon hit: +1d6 Necrotic, Psychic or Radiant, and you can spend a Hit Die to heal its roll + Con modifier (min 1).", { minLevel: 9, requires: "pact-of-the-blade" }),
  inv("mask-of-many-faces", "Mask of Many Faces", "Cast Disguise Self without a spell slot.", { minLevel: 2 }),
  inv("master-of-myriad-forms", "Master of Myriad Forms", "Cast Alter Self without a spell slot.", { minLevel: 5 }),
  inv("misty-visions", "Misty Visions", "Cast Silent Image without a spell slot.", { minLevel: 2 }),
  inv("one-with-shadows", "One with Shadows", "In Dim Light or Darkness, cast Invisibility on yourself without a spell slot.", { minLevel: 5 }),
  inv("otherworldly-leap", "Otherworldly Leap", "Cast Jump on yourself without a spell slot.", { minLevel: 2 }),
  inv("pact-of-the-blade", "Pact of the Blade", "Bonus Action: conjure or bond a pact weapon. You're proficient with it, can use it as a Spellcasting Focus, can use Charisma for its attacks and damage, and can make it deal Necrotic, Psychic or Radiant damage."),
  inv("pact-of-the-chain", "Pact of the Chain", "Learn Find Familiar and cast it as a Magic action without a slot, with special forms available. Give up one of your attacks to let the familiar attack with its Reaction."),
  inv("pact-of-the-tome", "Pact of the Tome", "After a Short or Long Rest, conjure a Book of Shadows holding three cantrips and two level 1 Ritual spells from any class list, prepared while you carry it."),
  ...DAMAGE_CANTRIPS.filter((c) => c.attackRoll).map((c) => inv(`repelling-blast:${c.id}`, `Repelling Blast (${c.name})`, `When ${c.name} hits a Large or smaller creature, push it up to 10 ft away.`, { minLevel: 2, needsCantrip: c.id })),
  inv("thirsting-blade", "Thirsting Blade", "Extra Attack with your pact weapon: attack twice with it when you take the Attack action.", { minLevel: 5, requires: "pact-of-the-blade" }),
  inv("visions-of-distant-realms", "Visions of Distant Realms", "Cast Arcane Eye without a spell slot.", { minLevel: 9 }),
  inv("whispers-of-the-grave", "Whispers of the Grave", "Cast Speak with Dead without a spell slot.", { minLevel: 7 }),
  inv("witch-sight", "Witch Sight", "Truesight with a range of 30 ft.", { minLevel: 15 }),
];

const ALL_LISTS: SpellListName[] = ["Bard", "Cleric", "Druid", "Paladin", "Ranger", "Sorcerer", "Warlock", "Wizard"];

const DAMAGE_TYPES = ["Acid", "Bludgeoning", "Cold", "Fire", "Lightning", "Necrotic", "Piercing", "Poison", "Psychic", "Radiant", "Slashing", "Thunder"];

const arcanum = (level: number, spellLevel: number): ClassChoice => ({
  id: `arcanum-${spellLevel}`,
  label: `Mystic Arcanum (level ${spellLevel})`,
  kind: "spell",
  gains: { [level]: 1 },
  replaceOnLevelUp: true,
  spellPick: { lists: ["Warlock"], levels: [spellLevel] },
  note: "Cast it once per Long Rest without a spell slot. You can replace it with another spell of the same level when you gain a Warlock level.",
});

export const WARLOCK_CHOICES: ClassChoice[] = [
  {
    id: "invocations",
    label: "Eldritch Invocations",
    kind: "option",
    start: "invocation",
    gains: { 2: 2, 5: 2, 7: 1, 9: 1, 12: 1, 15: 1, 18: 1 },
    replaceOnLevelUp: true,
    options: WARLOCK_INVOCATIONS,
    note: "Whenever you gain a Warlock level, you can replace one Invocation with another you qualify for.",
  },
  {
    id: "tome-cantrips",
    label: "Book of Shadows: cantrips",
    kind: "spell",
    requires: { choice: "invocations", option: "pact-of-the-tome" },
    onRequire: 3,
    tome: "cantrips",
    restChange: "shortOrLongRest",
    gains: {},
    spellPick: { lists: ALL_LISTS, levels: [0] },
    note: "Three cantrips from any class list. They count as Warlock spells. You can choose new ones after a Short or Long Rest.",
  },
  {
    id: "tome-rituals",
    label: "Book of Shadows: rituals",
    kind: "spell",
    requires: { choice: "invocations", option: "pact-of-the-tome" },
    onRequire: 2,
    tome: "rituals",
    restChange: "shortOrLongRest",
    gains: {},
    spellPick: { lists: ALL_LISTS, levels: [1], ritual: true },
    note: "Two level 1 Ritual spells from any class list. You can choose new ones after a Short or Long Rest.",
  },
  arcanum(11, 6),
  arcanum(13, 7),
  arcanum(15, 8),
  arcanum(17, 9),
  {
    id: "fiendish-resilience",
    label: "Fiendish Resilience",
    kind: "option",
    subclass: "fiend",
    gains: { 10: 1 },
    restChange: "shortOrLongRest",
    options: DAMAGE_TYPES.map((t) => ({ id: t, name: t, description: `Resistance to ${t} damage.` })),
    note: "Resistance to one damage type (not Force). Choose again after any Short or Long Rest.",
  },
];

/** Contact Other Plane from level 9 (Contact Patron). */
export const WARLOCK_ALWAYS_PREPARED: AlwaysPreparedGroup[] = [{ level: 9, spells: ["contact-other-plane"] }];

/** Patron spells at Warlock levels 3, 5, 7 and 9. */
const patron = (...tiers: string[][]): AlwaysPreparedGroup[] => [3, 5, 7, 9].map((level, i) => ({ level, spells: tiers[i] }));

export const WARLOCK_SUBCLASSES: Subclass[] = [
  {
    id: "archfey",
    classId: "warlock",
    name: "Archfey Patron",
    description: "Bargain with whimsical fey: an archfey, a hag, or a web of fey favors and debts.",
    alwaysPrepared: patron(["calm-emotions", "faerie-fire", "misty-step", "phantasmal-force", "sleep"], ["blink", "plant-growth"], ["dominate-beast", "greater-invisibility"], ["dominate-person", "seeming"]),
    features: [
      { level: 3, name: "Archfey Spells", description: "Calm Emotions, Faerie Fire, Misty Step, Phantasmal Force and Sleep at 3; Blink and Plant Growth at 5; Dominate Beast and Greater Invisibility at 7; Dominate Person and Seeming at 9. Always prepared." },
      { level: 3, name: "Steps of the Fey", description: "Cast Misty Step without a slot a number of times equal to your Charisma modifier (min once) per Long Rest. When you cast it, add Refreshing Step (you or a creature within 10 ft gains 1d10 Temporary HP) or Taunting Step (creatures within 5 ft of where you left make a Wisdom save or have Disadvantage attacking anyone but you)." },
      { level: 6, name: "Misty Escape", description: "Cast Misty Step as a Reaction when you take damage. New Steps of the Fey options: Disappearing Step (Invisible until your next turn or until you attack, deal damage or cast) and Dreadful Step (creatures within 5 ft of either space make a Wisdom save or take 2d10 Psychic)." },
      { level: 10, name: "Beguiling Defenses", description: "Immunity to Charmed. Reaction when hit: halve the damage, and the attacker makes a Wisdom save or takes Psychic damage equal to what you took. Once per Long Rest, or spend a Pact Magic slot." },
      { level: 14, name: "Bewitching Magic", description: "Right after casting an Enchantment or Illusion spell with an action and a slot, cast Misty Step without a slot as part of that action." },
    ],
  },
  {
    id: "celestial",
    classId: "warlock",
    name: "Celestial Patron",
    description: "Call on the power of the heavens: an empyrean, a couatl, a sphinx or a unicorn.",
    alwaysPrepared: patron(["aid", "cure-wounds", "guiding-bolt", "lesser-restoration", "light", "sacred-flame"], ["daylight", "revivify"], ["guardian-of-faith", "wall-of-fire"], ["greater-restoration", "summon-celestial"]),
    features: [
      { level: 3, name: "Celestial Spells", description: "Aid, Cure Wounds, Guiding Bolt, Lesser Restoration, Light and Sacred Flame at 3; Daylight and Revivify at 5; Guardian of Faith and Wall of Fire at 7; Greater Restoration and Summon Celestial at 9. Always prepared." },
      { level: 3, name: "Healing Light", description: "A pool of d6s equal to 1 + your Warlock level. Bonus Action: heal yourself or a creature within 60 ft, spending up to your Charisma modifier (min one) dice at once. The pool refills on a Long Rest." },
      { level: 6, name: "Radiant Soul", description: "Resistance to Radiant damage. Once per turn, add your Charisma modifier to one target's damage from your spell that deals Radiant or Fire damage." },
      { level: 10, name: "Celestial Resilience", description: "When you use Magical Cunning or finish a Short or Long Rest, gain Temporary HP equal to your Warlock level + Charisma modifier, and up to five creatures you can see gain half your Warlock level + your Charisma modifier." },
      { level: 14, name: "Searing Vengeance", description: "When you or an ally within 60 ft is about to make a Death Saving Throw, it regains half its HP maximum and can stand up; creatures you choose within 30 ft of it take 2d8 + Charisma modifier Radiant and are Blinded until the end of the turn. Once per Long Rest." },
    ],
  },
  {
    id: "fiend",
    classId: "warlock",
    name: "Fiend Patron",
    description: "Make a deal with the Lower Planes: a demon lord, an archdevil or another mighty fiend.",
    alwaysPrepared: patron(["burning-hands", "command", "scorching-ray", "suggestion"], ["fireball", "stinking-cloud"], ["fire-shield", "wall-of-fire"], ["geas", "insect-plague"]),
    features: [
      { level: 3, name: "Dark One's Blessing", description: "When you reduce an enemy to 0 HP, or someone else does within 10 ft of you, gain Temporary HP equal to your Charisma modifier + Warlock level (min 1)." },
      { level: 3, name: "Fiend Spells", description: "Burning Hands, Command, Scorching Ray and Suggestion at 3; Fireball and Stinking Cloud at 5; Fire Shield and Wall of Fire at 7; Geas and Insect Plague at 9. Always prepared." },
      { level: 6, name: "Dark One's Own Luck", description: "Add 1d10 to an ability check or saving throw after seeing the roll, once per roll. Uses equal to your Charisma modifier (min once) per Long Rest." },
      { level: 10, name: "Fiendish Resilience", description: "After each Short or Long Rest, choose a damage type other than Force: you have Resistance to it until you choose another." },
      { level: 14, name: "Hurl Through Hell", description: "Once per turn on an attack hit: the target makes a Charisma save or vanishes until the end of your next turn, taking 8d10 Psychic (unless it's a Fiend) and Incapacitated. Once per Long Rest, or spend a Pact Magic slot." },
    ],
  },
  {
    id: "great-old-one",
    classId: "warlock",
    name: "Great Old One Patron",
    description: "Unearth forbidden lore of ineffable beings from the Far Realm or elder gods.",
    alwaysPrepared: [
      ...patron(["detect-thoughts", "dissonant-whispers", "phantasmal-force", "hideous-laughter"], ["clairvoyance", "hunger-of-hadar"], ["confusion", "summon-aberration"], ["modify-memory", "telekinesis"]),
      { level: 10, spells: ["hex"] },
    ],
    features: [
      { level: 3, name: "Awakened Mind", description: "Bonus Action: telepathy with a creature within 30 ft, out to your Charisma modifier in miles (min 1), for minutes equal to your Warlock level. You must share a language." },
      { level: 3, name: "Great Old One Spells", description: "Detect Thoughts, Dissonant Whispers, Phantasmal Force and Tasha's Hideous Laughter at 3; Clairvoyance and Hunger of Hadar at 5; Confusion and Summon Aberration at 7; Modify Memory and Telekinesis at 9. Always prepared." },
      { level: 3, name: "Psychic Spells", description: "Your damaging Warlock spells can deal Psychic damage instead, and your Enchantment and Illusion Warlock spells need no Verbal or Somatic components." },
      { level: 6, name: "Clairvoyant Combatant", description: "When you form an Awakened Mind bond, the creature makes a Wisdom save or has Disadvantage attacking you while you have Advantage attacking it, for the bond's duration. Once per Short or Long Rest, or spend a Pact Magic slot." },
      { level: 10, name: "Eldritch Hex", description: "Hex is always prepared; its target also has Disadvantage on saves with the chosen ability." },
      { level: 10, name: "Thought Shield", description: "Your thoughts can't be read unless you allow it. Resistance to Psychic damage, and a creature that deals Psychic damage to you takes the same amount." },
      { level: 14, name: "Create Thrall", description: "Summon Aberration can skip Concentration (lasting 1 minute instead) and arrives with Temporary HP equal to your Warlock level + Charisma modifier; once per turn, its hit on your Hex target adds Hex's damage as Psychic." },
    ],
  },
];
