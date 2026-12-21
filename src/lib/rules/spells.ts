import { HIGHER_ROWS, type SpellRow } from "./spells-higher";
import type { SpellListName, SpellSchool } from "./types";

// 2024 rules: every cantrip and level 1 spell, with the details a sheet and a
// future tabletop need. Summaries are short, in our own words.
// Levels 2–9 live in spells-higher.ts in the same row format.

export interface Spell {
  id: string;
  name: string;
  level: number; // 0 = cantrip
  school: SpellSchool;
  classes: SpellListName[];
  castingTime: string;
  range: string;
  components: string; // e.g. "V, S, M"
  duration: string;
  concentration: boolean;
  ritual: boolean;
  summary: string;
}

const L: Record<string, SpellListName> = { B: "Bard", C: "Cleric", D: "Druid", P: "Paladin", R: "Ranger", S: "Sorcerer", K: "Warlock", W: "Wizard" };


const A = "Action";
const BA = "Bonus Action";
const RE = "Reaction";

const LOW_ROWS: SpellRow[] = [
  // ---------------------------------------------------------------- Cantrips
  ["Acid Splash", 0, "Evocation", "SW", A, "60 ft", "V, S", "Instantaneous", "", "Hurl acid at up to two creatures within 5 ft of each other; 1d6 Acid on a failed Dex save."],
  ["Blade Ward", 0, "Abjuration", "BSKW", A, "Self", "V, S", "1 minute", "c", "Attackers subtract 1d4 from attack rolls against you."],
  ["Chill Touch", 0, "Necromancy", "SKW", A, "Touch", "V, S", "Instantaneous", "", "Melee spell attack for 1d10 Necrotic; the target can't regain Hit Points until your next turn."],
  ["Dancing Lights", 0, "Illusion", "BSW", A, "120 ft", "V, S, M", "1 minute", "c", "Create up to four torch-like lights you can move around."],
  ["Druidcraft", 0, "Transmutation", "D", A, "30 ft", "V, S", "Instantaneous", "", "Small nature effects: predict weather, bloom a flower, light or snuff a small flame."],
  ["Eldritch Blast", 0, "Evocation", "K", A, "120 ft", "V, S", "Instantaneous", "", "Ranged spell attack for 1d10 Force; more beams at higher levels."],
  ["Elementalism", 0, "Transmutation", "DSW", A, "30 ft", "V, S", "Instantaneous", "", "Minor elemental tricks with air, earth, fire and water."],
  ["Fire Bolt", 0, "Evocation", "SW", A, "120 ft", "V, S", "Instantaneous", "", "Ranged spell attack for 1d10 Fire; ignites unattended flammable objects."],
  ["Friends", 0, "Enchantment", "BSKW", A, "10 ft", "S, M", "1 minute", "c", "A creature that fails a Wis save is Charmed by you; it knows afterwards."],
  ["Guidance", 0, "Divination", "CD", A, "Touch", "V, S", "1 minute", "c", "A willing creature adds 1d4 to ability checks with one chosen skill."],
  ["Light", 0, "Evocation", "BCSW", A, "Touch", "V, M", "1 hour", "", "An object sheds bright light in a 20-ft radius."],
  ["Mage Hand", 0, "Conjuration", "BSKW", A, "30 ft", "V, S", "1 minute", "", "A spectral hand manipulates objects up to 10 lb."],
  ["Mending", 0, "Transmutation", "BCDSW", "1 minute", "Touch", "V, S, M", "Instantaneous", "", "Repair a single break or tear in an object."],
  ["Message", 0, "Transmutation", "BDSW", A, "120 ft", "S, M", "1 round", "", "Whisper a message to a creature, which can whisper back."],
  ["Minor Illusion", 0, "Illusion", "BSKW", A, "30 ft", "S, M", "1 minute", "", "Create a sound or a small still image."],
  ["Mind Sliver", 0, "Enchantment", "SKW", A, "60 ft", "V", "1 round", "", "1d6 Psychic on a failed Int save, and the target subtracts 1d4 from its next saving throw."],
  ["Poison Spray", 0, "Necromancy", "DSKW", A, "30 ft", "V, S", "Instantaneous", "", "Ranged spell attack for 1d12 Poison."],
  ["Prestidigitation", 0, "Transmutation", "BSKW", A, "10 ft", "V, S", "Up to 1 hour", "", "Harmless magic tricks: sparks, clean or soil, chill or warm, small marks."],
  ["Produce Flame", 0, "Conjuration", "D", BA, "Self", "V, S", "10 minutes", "", "A flame in your hand gives light and can be hurled for 1d8 Fire."],
  ["Ray of Frost", 0, "Evocation", "SW", A, "60 ft", "V, S", "Instantaneous", "", "Ranged spell attack for 1d8 Cold and −10 ft Speed."],
  ["Resistance", 0, "Abjuration", "CD", A, "Touch", "V, S", "1 minute", "c", "Reduce damage of one chosen type by 1d4 once per turn."],
  ["Sacred Flame", 0, "Evocation", "C", A, "60 ft", "V, S", "Instantaneous", "", "Radiant flame for 1d8 on a failed Dex save; ignores cover."],
  ["Shillelagh", 0, "Transmutation", "D", BA, "Self", "V, S, M", "1 minute", "", "Your club or quarterstaff uses your spellcasting ability and a bigger damage die."],
  ["Shocking Grasp", 0, "Evocation", "SW", A, "Touch", "V, S", "Instantaneous", "", "Melee spell attack for 1d8 Lightning; the target can't make Opportunity Attacks."],
  ["Sorcerous Burst", 0, "Evocation", "S", A, "120 ft", "V, S", "Instantaneous", "", "Ranged spell attack for 1d8 of a chosen element; 8s explode for extra dice."],
  ["Spare the Dying", 0, "Necromancy", "CD", A, "15 ft", "V, S", "Instantaneous", "", "Stabilize a creature at 0 Hit Points."],
  ["Starry Wisp", 0, "Evocation", "BD", A, "60 ft", "V, S", "Instantaneous", "", "Ranged spell attack for 1d8 Radiant; the target can't be Invisible."],
  ["Thaumaturgy", 0, "Transmutation", "C", A, "30 ft", "V", "Up to 1 minute", "", "Minor wonders: booming voice, flickering flames, tremors, slamming doors."],
  ["Thorn Whip", 0, "Transmutation", "D", A, "30 ft", "V, S, M", "Instantaneous", "", "Melee spell attack for 1d6 Piercing and pull the target 10 ft closer."],
  ["Thunderclap", 0, "Evocation", "BDSKW", A, "Self", "S", "Instantaneous", "", "Creatures within 5 ft take 1d6 Thunder on a failed Con save."],
  ["Toll the Dead", 0, "Necromancy", "CKW", A, "60 ft", "V, S", "Instantaneous", "", "1d8 Necrotic on a failed Wis save, or 1d12 if the target is hurt."],
  ["True Strike", 0, "Divination", "BSKW", A, "Self", "S, M", "Instantaneous", "", "Attack with a weapon using your spellcasting ability, optionally dealing Radiant damage."],
  ["Vicious Mockery", 0, "Enchantment", "B", A, "60 ft", "V", "Instantaneous", "", "1d6 Psychic on a failed Wis save and Disadvantage on its next attack."],
  ["Word of Radiance", 0, "Evocation", "C", A, "Self", "V, M", "Instantaneous", "", "Chosen creatures within 5 ft take 1d6 Radiant on a failed Con save."],

  // ---------------------------------------------------------------- Level 1
  ["Alarm", 1, "Abjuration", "RW", "1 minute", "30 ft", "V, S, M", "8 hours", "r", "Set a ward that alerts you when a creature enters the area."],
  ["Animal Friendship", 1, "Enchantment", "BDR", A, "30 ft", "V, S, M", "24 hours", "", "A Beast that fails a Wis save is Charmed by you."],
  ["Armor of Agathys", 1, "Abjuration", "K", BA, "Self", "V, S, M", "1 hour", "", "Gain 5 Temporary Hit Points; melee attackers take 5 Cold while they last."],
  ["Arms of Hadar", 1, "Conjuration", "K", A, "Self", "V, S", "Instantaneous", "", "Tendrils deal 2d6 Necrotic to creatures within 10 ft on a failed Str save; no Reactions."],
  ["Bane", 1, "Enchantment", "BCK", A, "30 ft", "V, S, M", "1 minute", "c", "Up to three creatures subtract 1d4 from attack rolls and saves."],
  ["Bless", 1, "Enchantment", "CP", A, "30 ft", "V, S, M", "1 minute", "c", "Up to three creatures add 1d4 to attack rolls and saves."],
  ["Burning Hands", 1, "Evocation", "SW", A, "Self (15-ft cone)", "V, S", "Instantaneous", "", "3d6 Fire in a cone on a failed Dex save, half on a success."],
  ["Charm Person", 1, "Enchantment", "BDSKW", A, "30 ft", "V, S", "1 hour", "", "A Humanoid that fails a Wis save is Charmed by you."],
  ["Chromatic Orb", 1, "Evocation", "SW", A, "90 ft", "V, S, M", "Instantaneous", "", "Ranged spell attack for 3d8 of a chosen type; can leap to another target."],
  ["Color Spray", 1, "Illusion", "BSW", A, "Self (15-ft cone)", "V, S, M", "Instantaneous", "", "Creatures in a cone that fail a Con save are Blinded until your next turn ends."],
  ["Command", 1, "Enchantment", "BCP", A, "60 ft", "V", "Instantaneous", "", "A creature that fails a Wis save obeys a one-word command on its next turn."],
  ["Compelled Duel", 1, "Enchantment", "P", BA, "30 ft", "V", "1 minute", "c", "A creature that fails a Wis save has Disadvantage attacking others and can't easily move away from you."],
  ["Comprehend Languages", 1, "Divination", "BSKW", A, "Self", "V, S, M", "1 hour", "r", "Understand any spoken or written language."],
  ["Create or Destroy Water", 1, "Transmutation", "CD", A, "30 ft", "V, S, M", "Instantaneous", "", "Create or destroy up to 10 gallons of water, or rain or fog."],
  ["Cure Wounds", 1, "Abjuration", "BCDPR", A, "Touch", "V, S", "Instantaneous", "", "A creature regains 2d8 + your spellcasting modifier Hit Points."],
  ["Detect Evil and Good", 1, "Divination", "CP", A, "Self", "V, S", "10 minutes", "c", "Sense Aberrations, Celestials, Elementals, Fey, Fiends and Undead within 30 ft."],
  ["Detect Magic", 1, "Divination", "BCDPRSKW", A, "Self", "V, S", "10 minutes", "cr", "Sense magic within 30 ft and see its aura and school."],
  ["Detect Poison and Disease", 1, "Divination", "CDPR", A, "Self", "V, S, M", "10 minutes", "cr", "Sense poisons, poisonous creatures and diseases within 30 ft."],
  ["Disguise Self", 1, "Illusion", "BSW", A, "Self", "V, S", "1 hour", "", "Change how you look, including clothing and equipment."],
  ["Dissonant Whispers", 1, "Enchantment", "B", A, "60 ft", "V", "Instantaneous", "", "3d6 Psychic on a failed Wis save, and the target must use its Reaction to flee."],
  ["Divine Favor", 1, "Transmutation", "P", BA, "Self", "V, S", "1 minute", "", "Your weapon attacks deal an extra 1d4 Radiant damage."],
  ["Divine Smite", 1, "Evocation", "P", "Bonus Action, after hitting", "Self", "V", "Instantaneous", "", "Your hit deals an extra 2d8 Radiant, or more against Fiends and Undead."],
  ["Ensnaring Strike", 1, "Conjuration", "R", "Bonus Action, after hitting", "Self", "V", "1 minute", "c", "Vines may Restrain the target and deal 1d6 Piercing each turn."],
  ["Entangle", 1, "Conjuration", "DR", A, "90 ft", "V, S", "1 minute", "c", "Grasping plants in a 20-ft square Restrain creatures that fail a Str save."],
  ["Expeditious Retreat", 1, "Transmutation", "SKW", BA, "Self", "V, S", "10 minutes", "c", "Take the Dash action as a Bonus Action."],
  ["Faerie Fire", 1, "Evocation", "BD", A, "60 ft", "V", "1 minute", "c", "Outline creatures in light; attacks against them have Advantage and they can't be Invisible."],
  ["False Life", 1, "Necromancy", "SW", A, "Self", "V, S, M", "Instantaneous", "", "Gain 2d4 + 4 Temporary Hit Points."],
  ["Feather Fall", 1, "Transmutation", "BSW", RE, "60 ft", "V, M", "1 minute", "", "Up to five falling creatures descend slowly and take no falling damage."],
  ["Find Familiar", 1, "Conjuration", "W", "1 hour", "10 ft", "V, S, M", "Instantaneous", "r", "Summon a spirit familiar in an animal form that helps you."],
  ["Floating Disk", 1, "Conjuration", "W", A, "30 ft", "V, S, M", "1 hour", "r", "A floating disk carries up to 500 lb and follows you."],
  ["Fog Cloud", 1, "Conjuration", "DRSW", A, "120 ft", "V, S", "1 hour", "c", "A 20-ft-radius sphere of fog Heavily Obscures the area."],
  ["Goodberry", 1, "Conjuration", "DR", A, "Self", "V, S, M", "24 hours", "", "Ten berries each restore 1 Hit Point and a day's nourishment."],
  ["Grease", 1, "Conjuration", "SW", A, "60 ft", "V, S, M", "1 minute", "", "Slick grease in a 10-ft square can knock creatures Prone."],
  ["Guiding Bolt", 1, "Evocation", "C", A, "120 ft", "V, S", "1 round", "", "Ranged spell attack for 4d6 Radiant; the next attack against the target has Advantage."],
  ["Hail of Thorns", 1, "Conjuration", "R", "Bonus Action, after hitting", "Self", "V", "Instantaneous", "", "Thorns burst around your target: 1d10 Piercing on a failed Dex save."],
  ["Healing Word", 1, "Abjuration", "BCD", BA, "60 ft", "V", "Instantaneous", "", "A creature regains 2d4 + your spellcasting modifier Hit Points."],
  ["Hellish Rebuke", 1, "Evocation", "K", RE, "60 ft", "V, S", "Instantaneous", "", "When damaged, the attacker takes 2d10 Fire on a failed Dex save."],
  ["Heroism", 1, "Enchantment", "BP", A, "Touch", "V, S", "1 minute", "c", "A creature is immune to Frightened and gains Temporary Hit Points each turn."],
  ["Hex", 1, "Enchantment", "K", BA, "90 ft", "V, S, M", "1 hour", "c", "Deal an extra 1d6 Necrotic when you hit the target; it has Disadvantage on one ability's checks."],
  ["Hideous Laughter", 1, "Enchantment", "BKW", A, "30 ft", "V, S, M", "1 minute", "c", "A creature that fails a Wis save falls Prone laughing and is Incapacitated."],
  ["Hunter's Mark", 1, "Divination", "R", BA, "90 ft", "V", "1 hour", "c", "Deal an extra 1d6 Force when you hit the marked target, and track it with Advantage."],
  ["Ice Knife", 1, "Conjuration", "DSW", A, "60 ft", "S, M", "Instantaneous", "", "Ranged spell attack for 1d10 Piercing, then it explodes for 2d6 Cold nearby."],
  ["Identify", 1, "Divination", "BW", "1 minute", "Touch", "V, S, M", "Instantaneous", "r", "Learn a magic item's properties or the spells affecting a creature."],
  ["Illusory Script", 1, "Illusion", "BKW", "1 minute", "Touch", "S, M", "10 days", "r", "Write a message only chosen creatures can read."],
  ["Inflict Wounds", 1, "Necromancy", "C", A, "Touch", "V, S", "Instantaneous", "", "2d10 Necrotic on a failed Con save, half on a success."],
  ["Jump", 1, "Transmutation", "DRSW", BA, "Touch", "V, S, M", "1 minute", "", "A creature can jump much farther."],
  ["Longstrider", 1, "Transmutation", "BDRW", A, "Touch", "V, S, M", "1 hour", "", "A creature's Speed increases by 10 ft."],
  ["Mage Armor", 1, "Abjuration", "SW", A, "Touch", "V, S, M", "8 hours", "", "An unarmored creature's base AC becomes 13 + its Dex modifier."],
  ["Magic Missile", 1, "Evocation", "SW", A, "120 ft", "V, S", "Instantaneous", "", "Three darts each deal 1d4 + 1 Force and always hit."],
  ["Protection from Evil and Good", 1, "Abjuration", "CDPKW", A, "Touch", "V, S, M", "10 minutes", "c", "Protect a creature from Aberrations, Celestials, Elementals, Fey, Fiends and Undead."],
  ["Purify Food and Drink", 1, "Transmutation", "CDP", A, "10 ft", "V, S", "Instantaneous", "r", "Remove poison and rot from food and drink nearby."],
  ["Ray of Sickness", 1, "Necromancy", "SW", A, "60 ft", "V, S", "Instantaneous", "", "Ranged spell attack for 2d8 Poison, and the target may be Poisoned."],
  ["Sanctuary", 1, "Abjuration", "C", BA, "30 ft", "V, S, M", "1 minute", "", "Attackers must pass a Wis save or choose a new target."],
  ["Searing Smite", 1, "Evocation", "P", "Bonus Action, after hitting", "Self", "V", "1 minute", "", "Your hit deals an extra 1d6 Fire and sets the target burning."],
  ["Shield", 1, "Abjuration", "SW", RE, "Self", "V, S", "1 round", "", "+5 AC until your next turn, including against the triggering attack."],
  ["Shield of Faith", 1, "Abjuration", "CP", BA, "60 ft", "V, S, M", "10 minutes", "c", "A creature gains +2 AC."],
  ["Silent Image", 1, "Illusion", "BSW", A, "60 ft", "V, S, M", "10 minutes", "c", "Create a moving visual illusion up to a 15-ft cube."],
  ["Sleep", 1, "Enchantment", "BSW", A, "60 ft", "V, S, M", "1 minute", "c", "Creatures in a 5-ft sphere become Incapacitated, then Unconscious, if they fail Wis saves."],
  ["Speak with Animals", 1, "Divination", "BDRK", A, "Self", "V, S", "10 minutes", "r", "Talk with Beasts."],
  ["Thunderous Smite", 1, "Evocation", "P", "Bonus Action, after hitting", "Self", "V", "Instantaneous", "", "Your hit deals an extra 2d6 Thunder and can push and knock the target Prone."],
  ["Thunderwave", 1, "Evocation", "BDSW", A, "Self (15-ft cube)", "V, S", "Instantaneous", "", "2d8 Thunder and a 10-ft push on a failed Con save, half on a success."],
  ["Unseen Servant", 1, "Conjuration", "BKW", A, "60 ft", "V, S, M", "1 hour", "r", "An invisible force performs simple tasks for you."],
  ["Witch Bolt", 1, "Evocation", "SKW", A, "60 ft", "V, S, M", "1 minute", "c", "Ranged spell attack for 2d12 Lightning, and you can repeat 1d12 each turn."],
  ["Wrathful Smite", 1, "Necromancy", "P", "Bonus Action, after hitting", "Self", "V", "1 minute", "", "Your hit deals an extra 1d6 Necrotic and may Frighten the target."],
];

const slug = (name: string) => name.toLowerCase().replace(/'/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export const SPELLS: Spell[] = [...LOW_ROWS, ...HIGHER_ROWS].map(([name, level, school, classes, castingTime, range, components, duration, flags, summary]) => ({
  id: slug(name),
  name,
  level,
  school,
  classes: [...classes].map((c) => L[c]),
  castingTime,
  range,
  components,
  duration,
  concentration: flags.includes("c"),
  ritual: flags.includes("r"),
  summary,
}));

const BY_ID = new Map(SPELLS.map((s) => [s.id, s]));
export const getSpell = (id: string) => BY_ID.get(id);

export function spellsFor(list: SpellListName, level: number): Spell[] {
  return SPELLS.filter((s) => s.level === level && s.classes.includes(list));
}
