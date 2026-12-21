// Everything money can buy: adventuring gear, tools, packs, ammunition, mounts, vehicles and services,
// with prices, weights and what each does. From the SRD 5.2 "Equipment" chapter (CC-BY-4.0, see
// SRD_ATTRIBUTION), shortened. Weapons and armor are in weapons.ts and equipment.ts; CATALOG joins them.

import { GAMING_SETS, MUSICAL_INSTRUMENTS } from "./abilities";
import { ARMOR } from "./equipment";
import type { Ability } from "./types";
import { WEAPONS } from "./weapons";

export type GearGroup = "Weapons" | "Armor" | "Ammunition" | "Adventuring gear" | "Packs" | "Spellcasting focuses" | "Tools" | "Mounts" | "Tack and vehicles" | "Barding" | "Ships";

export interface Gear {
  id: string;
  name: string;
  group: GearGroup;
  /** Price in GP for one (or one bundle). */
  cost: number;
  /** Pounds for one (or one bundle). */
  weight: number;
  text: string;
  /** Sold in bundles of this many pieces, which are counted one by one (ammunition, Iron Spikes). */
  bundle?: number;
  /** What a pack holds: gear ids and quantities. */
  contents?: [string, number][];
  /** A magic item: no Crafter discount, and the nonmagical crafting rules don't apply. */
  magic?: boolean;
  /** Uses in one item before it's spent (Healer's Kit). */
  uses?: number;
  /** Used up when used: potions, thrown flasks, rations. */
  consumable?: boolean;
  /** Hit Points restored when drunk. */
  heal?: { dice: number; sides: number; plus: number };
  /** The weapon it is or also counts as (a staff focus is a Quarterstaff). */
  weapon?: string;
  /** Pounds an animal carries. */
  capacity?: number;
  /** Not in any shop's list (a Wizard's spellbook). */
  notSold?: boolean;
}

const slug = (name: string) => name.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
type Extra = Partial<Omit<Gear, "name" | "cost" | "weight" | "text">>;
const row =
  (group: GearGroup) =>
  (name: string, cost: number, weight: number, text: string, extra: Extra = {}): Gear => ({ id: slug(name), name, group, cost, weight, text, ...extra });

const g = row("Adventuring gear");
const used = { consumable: true };

const ADVENTURING: Gear[] = [
  g("Acid", 25, 1, "Replace one attack of the Attack action to throw it at a target within 20 ft: Dexterity save or 2d6 Acid damage.", used),
  g("Alchemist's Fire", 50, 1, "Replace one attack of the Attack action to throw it at a target within 20 ft: Dexterity save or 1d4 Fire damage and it starts burning (1d4 Fire at the start of each of its turns).", used),
  g("Antitoxin", 50, 0, "Bonus Action: Advantage on saves to avoid or end Poisoned for 1 hour.", used),
  g("Backpack", 2, 5, "Holds 30 lb within 1 cubic foot. Works as a saddlebag."),
  g("Ball Bearings", 1, 2, "Utilize: cover a level 10-ft square within 10 ft. Entering it: DC 10 Dexterity save or Prone. 10 minutes to pick up."),
  g("Barrel", 2, 70, "Holds 40 gallons or 4 cubic feet of dry goods."),
  g("Basket", 0.4, 2, "Holds 40 lb within 2 cubic feet."),
  g("Bedroll", 1, 7, "Sleeps one Small or Medium creature. You succeed on saves against extreme cold while in it."),
  g("Bell", 1, 0, "Utilize: rings loud enough to be heard 60 ft away."),
  g("Blanket", 0.5, 3, "Advantage on saves against extreme cold while wrapped in it."),
  g("Block and Tackle", 1, 5, "Hoist up to four times the weight you can normally lift."),
  g("Book", 25, 5, "An accurate nonfiction book gives +5 to Intelligence (Arcana, History, Nature or Religion) checks about its topic."),
  g("Glass Bottle", 2, 2, "Holds 1½ pints."),
  g("Bucket", 0.05, 2, "Holds half a cubic foot."),
  g("Caltrops", 1, 2, "Utilize: cover a 5-ft square within 5 ft. Entering it: DC 15 Dexterity save or 1 Piercing damage and Speed 0 until its next turn. 10 minutes to pick up."),
  g("Candle", 0.01, 0, "Burns 1 hour: Bright Light 5 ft, Dim Light 5 ft more.", used),
  g("Crossbow Bolt Case", 1, 1, "Holds 20 Bolts."),
  g("Map or Scroll Case", 1, 1, "Holds 10 sheets of paper or 5 of parchment."),
  g("Chain", 5, 10, "Utilize: DC 13 Strength (Athletics) to bind a Grappled, Incapacitated or Restrained creature within 5 ft (Restrained if its legs are bound). Escape: DC 18 Dexterity (Acrobatics). Burst: DC 20 Strength (Athletics)."),
  g("Chest", 5, 25, "Holds 12 cubic feet."),
  g("Climber's Kit", 25, 12, "Utilize: anchor yourself. You can't fall or move more than 25 ft from the anchor until you undo it (Bonus Action)."),
  g("Fine Clothes", 15, 6, "Expensive and well made. Some events and places admit only people dressed like this."),
  g("Traveler's Clothes", 2, 4, "Sturdy clothes for travel in any weather."),
  g("Component Pouch", 25, 2, "Watertight, and holds every free Material component of your spells."),
  g("Costume", 5, 4, "Advantage on ability checks to pass as the person or kind of person it shows."),
  g("Crowbar", 2, 5, "Advantage on Strength checks where leverage helps."),
  g("Flask", 0.02, 1, "Holds 1 pint."),
  g("Grappling Hook", 2, 4, "Utilize: throw it at a catch within 50 ft; DC 13 Dexterity (Acrobatics) to hold. With a rope tied on, you can climb it."),
  g("Healer's Kit", 5, 3, "Ten uses. Utilize: spend one to stabilize an Unconscious creature at 0 HP without a Medicine check.", { uses: 10 }),
  g("Holy Water", 25, 1, "Replace one attack of the Attack action to throw it at a creature within 20 ft: Dexterity save or 2d8 Radiant damage if it's a Fiend or Undead.", used),
  g("Hunting Trap", 5, 25, "Utilize: set it. Stepping on it: DC 13 Dexterity save or 1d4 Piercing damage, Speed 0 until its next turn, and held by a 3-ft chain. Action: DC 13 Strength (Athletics) to free it; each failure deals 1 Piercing damage."),
  g("Ink", 10, 0, "1 ounce, enough for about 500 pages."),
  g("Ink Pen", 0.02, 0, "For writing or drawing with ink."),
  g("Jug", 0.02, 4, "Holds 1 gallon."),
  g("Ladder", 0.1, 25, "10 ft tall. You climb to move on it."),
  g("Lamp", 0.5, 1, "Burns Oil: Bright Light 15 ft, Dim Light 30 ft more."),
  g("Bullseye Lantern", 10, 2, "Burns Oil: Bright Light in a 60-ft Cone, Dim Light 60 ft more."),
  g("Hooded Lantern", 5, 2, "Burns Oil: Bright Light 30 ft, Dim Light 30 ft more. Bonus Action: lower the hood (Dim Light 5 ft) or raise it."),
  g("Lock", 10, 1, "Comes with a key. Without it: Thieves' Tools and a DC 15 Dexterity (Sleight of Hand) check."),
  g("Magnifying Glass", 100, 0, "Advantage on checks to appraise or inspect something detailed. Starts a fire in 5 minutes in sunlight."),
  g("Manacles", 2, 6, "Utilize: DC 13 Dexterity (Sleight of Hand) to bind a Grappled, Incapacitated or Restrained Small or Medium creature within 5 ft: Disadvantage on its attacks, and Restrained if fixed in place. Escape: DC 20 Dexterity (Sleight of Hand). Burst: DC 25 Strength (Athletics). Pick the lock: DC 15."),
  g("Map", 1, 0, "An accurate map gives +5 to Wisdom (Survival) checks to find your way there."),
  g("Mirror", 5, 0.5, "Steel hand mirror: peek around corners or signal with light."),
  g("Net", 1, 3, "Replace one attack of the Attack action to throw it at a creature within 15 ft: Dexterity save or Restrained (Huge or larger succeeds). Escape: it or a creature within 5 ft takes an action and makes a DC 10 Strength (Athletics) check, or the net is destroyed (AC 10, 5 HP, Immunity to Bludgeoning, Poison and Psychic damage)."),
  g("Oil", 0.1, 1, "Throw it at a target within 20 ft (replacing one attack): Dexterity save or covered for 1 minute, taking 5 extra Fire damage from fire. Or pour it on a level 5-ft square within 5 ft (Utilize): lit, it burns 2 rounds, dealing 5 Fire damage to a creature that enters or ends its turn there (once per turn). Or fuel a lamp or lantern for 6 hours, which you can put out (Utilize) and light again.", used),
  g("Paper", 0.2, 0, "One sheet, about 250 words.", used),
  g("Parchment", 0.1, 0, "One sheet, about 250 words.", used),
  g("Perfume", 5, 0, "For 1 hour, Advantage on Charisma (Persuasion) checks to influence an Indifferent Humanoid within 5 ft.", used),
  g("Basic Poison", 100, 0, "Bonus Action: coat one weapon or three pieces of ammunition. For 1 minute or until the damage is dealt, a Piercing or Slashing hit deals 1d4 extra Poison damage.", used),
  g("Pole", 0.05, 7, "10 ft long: touch something up to 10 ft away. Advantage on Strength (Athletics) checks to jump when you vault with it."),
  g("Iron Pot", 2, 10, "Holds 1 gallon."),
  g("Potion of Healing", 50, 0.5, "Bonus Action: drink it, or give it to a creature within 5 ft, to regain 2d4 + 2 HP.", { consumable: true, magic: true, heal: { dice: 2, sides: 4, plus: 2 } }),
  g("Pouch", 0.5, 1, "Holds 6 lb within one-fifth of a cubic foot."),
  g("Quiver", 1, 1, "Holds 20 Arrows."),
  g("Portable Ram", 4, 35, "+4 to Strength checks to break down doors. One helper gives you Advantage."),
  g("Rations", 0.5, 2, "One day of travel food. Going without food risks Exhaustion.", used),
  g("Robe", 1, 4, "A robe of office or ceremony. Some events and places admit only people wearing the right one."),
  g("Rope", 1, 5, "Tie a knot: DC 10 Dexterity (Sleight of Hand). Burst: DC 20 Strength (Athletics). Can bind a Grappled, Incapacitated or Restrained creature (Restrained if its legs are bound); escape: DC 15 Dexterity (Acrobatics)."),
  g("Sack", 0.01, 0.5, "Holds 30 lb within 1 cubic foot."),
  g("Shovel", 2, 5, "Dig a hole 5 ft on each side in an hour, in soil or similar ground."),
  g("Signal Whistle", 0.05, 0, "Utilize: heard up to 600 ft away."),
  g("Spell Scroll (Cantrip)", 30, 0, "Cast the scroll's cantrip if it's on your class's list, without Material components. Save DC 13, attack +5. Used up by the casting.", { consumable: true, magic: true }),
  g("Spell Scroll (Level 1)", 50, 0, "Cast the scroll's level 1 spell if it's on your class's list, without Material components. Save DC 13, attack +5. Used up by the casting.", { consumable: true, magic: true }),
  g("Iron Spikes", 1, 5, "Utilize: hammer one into wood or earth with a blunt object to jam a door shut or hold a rope or chain.", { bundle: 10, consumable: true }),
  g("Spyglass", 1000, 1, "Things seen through it are twice their size."),
  g("String", 0.1, 0, "10 ft long. Utilize: tie a knot."),
  g("Tent", 2, 20, "Sleeps two Small or Medium creatures."),
  g("Tinderbox", 0.5, 1, "Light a candle, lamp, lantern or torch as a Bonus Action. Any other fire takes 1 minute."),
  g("Torch", 0.01, 1, "Burns 1 hour: Bright Light 20 ft, Dim Light 20 ft more. As a Simple Melee weapon it deals 1 Fire damage.", used),
  g("Vial", 1, 0, "Holds 4 ounces."),
  g("Waterskin", 0.2, 5, "Holds 4 pints (5 lb full). Going without water risks Exhaustion."),
  g("Spellbook", 0, 3, "A Wizard's spells. 100 pages.", { notSold: true }),
];

const ammo = row("Ammunition");
const AMMUNITION: Gear[] = [
  ammo("Arrows", 1, 1, "For Shortbows and Longbows. Kept in a Quiver.", { bundle: 20 }),
  ammo("Bolts", 1, 1.5, "For crossbows. Kept in a Crossbow Bolt Case.", { bundle: 20 }),
  ammo("Firearm Bullets", 3, 2, "For Muskets and Pistols. Kept in a Pouch.", { bundle: 10 }),
  ammo("Sling Bullets", 0.04, 1.5, "For Slings. Kept in a Pouch.", { bundle: 20 }),
  ammo("Needles", 1, 1, "For Blowguns. Kept in a Pouch.", { bundle: 50 }),
];

const focus = row("Spellcasting focuses");
const arcane = "Spellcasting Focus for a Sorcerer, Warlock or Wizard.";
const druidic = "Spellcasting Focus for a Druid or Ranger.";
const holy = "Spellcasting Focus for a Cleric or Paladin";
const FOCUSES: Gear[] = [
  focus("Arcane Focus (crystal)", 10, 1, arcane),
  focus("Arcane Focus (orb)", 20, 3, arcane),
  focus("Arcane Focus (rod)", 10, 2, arcane),
  focus("Arcane Focus (staff)", 5, 4, `${arcane} Also a Quarterstaff.`, { weapon: "quarterstaff" }),
  focus("Arcane Focus (wand)", 10, 1, arcane),
  focus("Druidic Focus (sprig of mistletoe)", 1, 0, druidic),
  focus("Druidic Focus (wooden staff)", 5, 4, `${druidic} Also a Quarterstaff.`, { weapon: "quarterstaff" }),
  focus("Druidic Focus (yew wand)", 10, 1, druidic),
  focus("Holy Symbol (amulet)", 5, 1, `${holy}, worn or held.`),
  focus("Holy Symbol (emblem)", 5, 0, `${holy}, on fabric or a Shield.`),
  focus("Holy Symbol (reliquary)", 5, 2, `${holy}, held.`),
];

const pack = (name: string, cost: number, weight: number, contents: [string, number][]) => row("Packs")(name, cost, weight, "", { contents });
const PACKS: Gear[] = [
  pack("Burglar's Pack", 16, 42, [["backpack", 1], ["ball-bearings", 1], ["bell", 1], ["candle", 10], ["crowbar", 1], ["hooded-lantern", 1], ["oil", 7], ["rations", 5], ["rope", 1], ["tinderbox", 1], ["waterskin", 1]]),
  pack("Diplomat's Pack", 39, 39, [["chest", 1], ["fine-clothes", 1], ["ink", 1], ["ink-pen", 5], ["lamp", 1], ["map-or-scroll-case", 2], ["oil", 4], ["paper", 5], ["parchment", 5], ["perfume", 1], ["tinderbox", 1]]),
  pack("Dungeoneer's Pack", 12, 55, [["backpack", 1], ["caltrops", 1], ["crowbar", 1], ["oil", 2], ["rations", 10], ["rope", 1], ["tinderbox", 1], ["torch", 10], ["waterskin", 1]]),
  pack("Entertainer's Pack", 40, 58.5, [["backpack", 1], ["bedroll", 1], ["bell", 1], ["bullseye-lantern", 1], ["costume", 3], ["mirror", 1], ["oil", 8], ["rations", 9], ["tinderbox", 1], ["waterskin", 1]]),
  pack("Explorer's Pack", 10, 55, [["backpack", 1], ["bedroll", 1], ["oil", 2], ["rations", 10], ["rope", 1], ["tinderbox", 1], ["torch", 10], ["waterskin", 1]]),
  pack("Priest's Pack", 33, 29, [["backpack", 1], ["blanket", 1], ["holy-water", 1], ["lamp", 1], ["rations", 7], ["robe", 1], ["tinderbox", 1]]),
  pack("Scholar's Pack", 40, 22, [["backpack", 1], ["book", 1], ["ink", 1], ["ink-pen", 1], ["lamp", 1], ["oil", 10], ["parchment", 10], ["tinderbox", 1]]),
];

/** What a tool does: the ability for its checks, what the Utilize action can do with it, and what it makes. */
export interface ToolInfo {
  ability: Ability;
  /** Each use with its DC. */
  utilize: [string, number][];
  /** Gear ids it can craft; Smith's and Woodcarver's Tools add weapons and armor (see craftingTools). */
  craft: string[];
}

const toolRow = (name: string, cost: number, weight: number, ability: Ability, utilize: [string, number][], craft: string[] = []) => ({ gear: row("Tools")(name, cost, weight, ""), info: { ability, utilize, craft } });
const GAMING: [string, number][] = [["tell whether someone is cheating", 10], ["win the game", 20]];
const MUSIC: [string, number][] = [["play a known tune", 10], ["improvise a song", 15]];
/** In the order of GAMING_SETS and MUSICAL_INSTRUMENTS. */
const GAMING_COST = [0.1, 1, 0.5, 1];
const MUSIC_COST: [number, number][] = [[30, 6], [6, 3], [25, 10], [2, 1], [3, 2], [35, 2], [30, 2], [12, 2], [2, 1], [30, 1]];
const ARCANE_FOCUSES = ["arcane-focus-crystal", "arcane-focus-orb", "arcane-focus-rod", "arcane-focus-staff", "arcane-focus-wand"];
const DRUIDIC_FOCUSES = ["druidic-focus-sprig-of-mistletoe", "druidic-focus-wooden-staff", "druidic-focus-yew-wand"];
const HOLY_SYMBOLS = ["holy-symbol-amulet", "holy-symbol-emblem", "holy-symbol-reliquary"];

const TOOL_ROWS = [
  toolRow("Alchemist's Supplies", 50, 8, "int", [["identify a substance", 15], ["start a fire", 15]], ["acid", "alchemists-fire", "component-pouch", "oil", "paper", "perfume"]),
  toolRow("Brewer's Supplies", 20, 9, "int", [["detect poisoned drink", 15], ["identify alcohol", 10]], ["antitoxin"]),
  toolRow("Calligrapher's Supplies", 10, 5, "dex", [["write in a hand that's hard to forge", 15]], ["ink"]),
  toolRow("Carpenter's Tools", 8, 6, "str", [["seal or pry open a door or container", 20]], ["club", "greatclub", "quarterstaff", "barrel", "chest", "ladder", "pole", "portable-ram", "torch"]),
  toolRow("Cartographer's Tools", 15, 6, "wis", [["draft a map of a small area", 15]], ["map"]),
  toolRow("Cobbler's Tools", 5, 5, "dex", [["give footwear Advantage on its wearer's next Dexterity (Acrobatics) check", 10]], ["climbers-kit"]),
  toolRow("Cook's Utensils", 1, 8, "wis", [["improve food's flavor", 10], ["detect spoiled or poisoned food", 15]], ["rations"]),
  toolRow("Glassblower's Tools", 30, 5, "int", [["tell what a glass object held in the past 24 hours", 15]], ["glass-bottle", "magnifying-glass", "spyglass", "vial"]),
  toolRow("Jeweler's Tools", 25, 2, "int", [["tell a gem's value", 15]], [...ARCANE_FOCUSES, ...HOLY_SYMBOLS]),
  toolRow("Leatherworker's Tools", 5, 5, "dex", [["add a design to a leather item", 10]], ["sling", "whip", "hide-armor", "leather-armor", "studded-leather-armor", "backpack", "crossbow-bolt-case", "map-or-scroll-case", "parchment", "pouch", "quiver", "waterskin"]),
  toolRow("Mason's Tools", 10, 8, "str", [["chisel a symbol or hole in stone", 10]], ["block-and-tackle"]),
  toolRow("Painter's Supplies", 10, 5, "wis", [["paint a recognizable image of something you've seen", 10]], [...DRUIDIC_FOCUSES, ...HOLY_SYMBOLS]),
  toolRow("Potter's Tools", 10, 3, "int", [["tell what a ceramic object held in the past 24 hours", 15]], ["jug", "lamp"]),
  toolRow("Smith's Tools", 20, 8, "str", [["pry open a door or container", 20]], ["ball-bearings", "bucket", "caltrops", "chain", "crowbar", "firearm-bullets", "grappling-hook", "iron-pot", "iron-spikes", "sling-bullets"]),
  toolRow("Tinker's Tools", 50, 10, "dex", [["put together a Tiny item from scrap, which falls apart in 1 minute", 20]], ["musket", "pistol", "bell", "bullseye-lantern", "flask", "hooded-lantern", "hunting-trap", "lock", "manacles", "mirror", "shovel", "signal-whistle", "tinderbox"]),
  toolRow("Weaver's Tools", 1, 5, "dex", [["mend a tear in clothing", 10], ["sew a Tiny design", 10]], ["padded-armor", "basket", "bedroll", "blanket", "fine-clothes", "net", "robe", "rope", "sack", "string", "tent", "travelers-clothes"]),
  toolRow("Woodcarver's Tools", 1, 5, "dex", [["carve a pattern in wood", 10]], ["club", "greatclub", "quarterstaff", ...ARCANE_FOCUSES, "arrows", "bolts", ...DRUIDIC_FOCUSES, "ink-pen", "needles"]),
  toolRow("Disguise Kit", 25, 3, "cha", [["apply makeup", 10]], ["costume"]),
  toolRow("Forgery Kit", 15, 5, "dex", [["copy 10 or fewer words of someone's handwriting", 15], ["duplicate a wax seal", 20]]),
  toolRow("Herbalism Kit", 5, 3, "int", [["identify a plant", 10]], ["antitoxin", "candle", "healers-kit", "potion-of-healing"]),
  toolRow("Navigator's Tools", 25, 2, "wis", [["plot a course", 10], ["find your position by the stars", 15]]),
  toolRow("Poisoner's Kit", 50, 2, "int", [["detect a poisoned object", 10]], ["basic-poison"]),
  toolRow("Thieves' Tools", 25, 1, "dex", [["pick a lock", 15], ["disarm a trap", 15]]),
  ...GAMING_SETS.map((name, i) => toolRow(name, GAMING_COST[i], 0, "wis", GAMING)),
  ...MUSICAL_INSTRUMENTS.map((name, i) => toolRow(name, MUSIC_COST[i][0], MUSIC_COST[i][1], "cha", MUSIC)),
];

export const TOOL_INFO: Record<string, ToolInfo> = Object.fromEntries(TOOL_ROWS.map((t) => [t.gear.id, t.info]));

const lb = (n: number) => `${n.toLocaleString("en-US")} lb`;
const mount = (name: string, cost: number, capacity: number) => row("Mounts")(name, cost, 0, `Carries ${lb(capacity)}, or pulls ${lb(capacity * 5)} including the vehicle.`, { capacity });
const MOUNTS: Gear[] = [
  mount("Camel", 50, 450),
  mount("Elephant", 200, 1320),
  mount("Draft Horse", 50, 540),
  mount("Riding Horse", 75, 480),
  mount("Mastiff", 25, 195),
  mount("Mule", 8, 420),
  mount("Pony", 30, 225),
  mount("Warhorse", 400, 540),
];

const tack = row("Tack and vehicles");
const TACK: Gear[] = [
  tack("Carriage", 100, 600, "Drawn by animals."),
  tack("Cart", 15, 200, "Drawn by animals."),
  tack("Chariot", 250, 100, "Drawn by animals."),
  tack("Sled", 20, 300, "Drawn by animals."),
  tack("Wagon", 35, 400, "Drawn by animals."),
  tack("Animal Feed (1 day)", 0.05, 10, "One animal for one day.", used),
  tack("Exotic Saddle", 60, 40, "Needed to ride an aquatic or flying mount. Includes bit, bridle and reins."),
  tack("Military Saddle", 20, 30, "Advantage on ability checks to stay mounted. Includes bit, bridle and reins."),
  tack("Riding Saddle", 10, 25, "Includes bit, bridle and reins."),
];

const ship = (name: string, cost: number, speed: string, crew: number, passengers: number, cargo: string, ac: number, hp: number, threshold?: number) =>
  row("Ships")(
    name,
    cost,
    name === "Rowboat" ? 100 : 0,
    `${speed} mph · crew ${crew} · ${passengers || "no"} passengers${cargo ? ` · cargo ${cargo} ton${cargo === "1" || cargo === "½" ? "" : "s"}` : ""} · AC ${ac}, ${hp} HP${threshold ? `, damage threshold ${threshold}` : ""}. ${name === "Airship" ? "Half speed against a strong wind." : name === "Keelboat" || name === "Rowboat" ? "For lakes and rivers: add the current (about 3 mph) going downstream; it can't be rowed against a strong one, but draft animals on the shore can pull it." : "Half speed against a strong wind; in a dead calm it must be rowed."}${crew > 1 ? " The crew are skilled hirelings." : ""}${passengers > 5 ? " Passengers sleep in hammocks; with private cabins it carries a fifth as many." : ""} Repairs while berthed: 1 day and 20 GP per HP (half that where supplies and labor are plentiful).`,
  );
const SHIPS: Gear[] = [
  ship("Airship", 40000, "8", 10, 20, "1", 13, 300),
  ship("Galley", 30000, "4", 80, 0, "150", 15, 500, 20),
  ship("Keelboat", 3000, "1", 1, 6, "½", 15, 100, 10),
  ship("Longship", 10000, "3", 40, 150, "10", 15, 300, 15),
  ship("Rowboat", 50, "1½", 1, 3, "", 11, 50),
  ship("Sailing Ship", 10000, "2", 20, 20, "100", 15, 300, 15),
  ship("Warship", 25000, "2½", 60, 60, "200", 15, 500, 20),
];

/** Barding: any armor for a mount, at four times the cost and twice the weight. */
const BARDING: Gear[] = ARMOR.filter((a) => a.category !== "Shield").map((a) => ({
  id: `barding-${a.id}`,
  name: `Barding (${a.name})`,
  group: "Barding",
  cost: a.cost * 4,
  weight: a.weight * 2,
  text: `${a.category} armor for a mount, base AC ${a.ac}.`,
}));

const WEAPON_GEAR: Gear[] = WEAPONS.map((w) => ({
  id: w.id,
  name: w.name,
  group: "Weapons",
  cost: w.cost,
  weight: w.weight,
  text: [`${w.category} ${w.kind}, ${w.damage}`, ...w.properties].join(" · "),
  weapon: w.id,
}));

const DEX_TEXT = { Light: " + Dex", Medium: " + Dex (max 2)", Heavy: "", Shield: "" };
const ARMOR_GEAR: Gear[] = ARMOR.map((a) => ({
  id: a.id,
  name: a.name,
  group: "Armor",
  cost: a.cost,
  weight: a.weight,
  text:
    a.category === "Shield"
      ? "+2 AC while held, with Shield training."
      : `${a.category}, AC ${a.ac}${DEX_TEXT[a.category]}${a.strength ? `, needs Strength ${a.strength}` : ""}${a.stealthDisadvantage ? ", Disadvantage on Stealth" : ""}`,
}));

export const CATALOG: Gear[] = [...WEAPON_GEAR, ...ARMOR_GEAR, ...AMMUNITION, ...ADVENTURING, ...PACKS, ...FOCUSES, ...TOOL_ROWS.map((t) => t.gear), ...MOUNTS, ...TACK, ...BARDING, ...SHIPS];

const BY_ID = new Map(CATALOG.map((x) => [x.id, x]));
export const getGear = (id: string | undefined): Gear | undefined => (id ? BY_ID.get(id) : undefined);

export const GEAR_GROUPS: GearGroup[] = ["Weapons", "Armor", "Ammunition", "Adventuring gear", "Packs", "Spellcasting focuses", "Tools", "Mounts", "Tack and vehicles", "Barding", "Ships"];
/** Groups kept with your animals or at a dock, not in your pack. */
export const NOT_CARRIED: GearGroup[] = ["Mounts", "Tack and vehicles", "Barding", "Ships"];

/** Find gear by the name a kit uses: "Arrows", "2 Pouches", "Torches", "Holy Symbol". */
export function gearByName(name: string): Gear | undefined {
  const n = name.toLowerCase();
  if (n === "holy symbol") return getGear("holy-symbol-amulet");
  return CATALOG.find((x) => {
    const c = x.name.toLowerCase();
    return n === c || n === `${c}s` || n === `${c}es`;
  });
}

/** What a pack holds, for display. */
export const packText = (p: Gear) => (p.contents ?? []).map(([id, n]) => `${n > 1 ? `${n} ` : ""}${getGear(id)?.name ?? id}`).join(", ");

/** Tools that can make an item, by tool name (none: the DM decides which tool). */
export function craftingTools(id: string): string[] {
  const weapon = WEAPONS.find((w) => w.id === id);
  const armor = ARMOR.find((a) => a.id === id);
  const out = TOOL_ROWS.filter((t) => t.info.craft.includes(id)).map((t) => t.gear.name);
  const smithWeapon = weapon?.kind === "Melee" && !["club", "greatclub", "quarterstaff", "whip"].includes(id);
  if (smithWeapon || (armor?.category === "Medium" && id !== "hide-armor") || armor?.category === "Heavy") out.push("Smith's Tools");
  if (weapon?.kind === "Ranged" && !["pistol", "musket", "sling"].includes(id)) out.push("Woodcarver's Tools");
  return out;
}

/** Days of work and GP to scribe a Spell Scroll, by spell level (0 is a cantrip). */
export const SCROLL_COSTS: { days: number; gp: number }[] = [
  { days: 1, gp: 15 },
  { days: 1, gp: 25 },
  { days: 3, gp: 100 },
  { days: 5, gp: 150 },
  { days: 10, gp: 1000 },
  { days: 25, gp: 1500 },
  { days: 40, gp: 10000 },
  { days: 50, gp: 12500 },
  { days: 60, gp: 15000 },
  { days: 120, gp: 50000 },
];

/**
 * Crafter feat, Fast Crafting: after a Long Rest, one of these with a tool you're proficient with. It
 * falls apart at the next Long Rest. Checked against the book's Fast Crafting table (its Leatherworker's
 * "Case" is either case here).
 */
export const FAST_CRAFTING: Record<string, string[]> = {
  "Carpenter's Tools": ["ladder", "torch"],
  "Leatherworker's Tools": ["crossbow-bolt-case", "map-or-scroll-case", "pouch"],
  "Mason's Tools": ["block-and-tackle"],
  "Potter's Tools": ["jug", "lamp"],
  "Smith's Tools": ["ball-bearings", "bucket", "caltrops", "grappling-hook", "iron-pot"],
  "Tinker's Tools": ["bell", "shovel", "tinderbox"],
  "Weaver's Tools": ["basket", "rope", "net", "tent"],
  "Woodcarver's Tools": ["club", "greatclub", "quarterstaff"],
};

/** Services and living costs: paid, not carried. */
export interface Service {
  name: string;
  /** GP per unit. */
  cost: number;
  unit: string;
}

const s = (name: string, cost: number, unit: string): Service => ({ name, cost, unit });
export const SERVICES: Record<string, Service[]> = {
  "Lifestyle (covers food and lodging)": [s("Wretched", 0, "day"), s("Squalid", 0.1, "day"), s("Poor", 0.2, "day"), s("Modest", 1, "day"), s("Comfortable", 2, "day"), s("Wealthy", 4, "day"), s("Aristocratic", 10, "day")],
  "Inn stay": [s("Squalid inn", 0.07, "day"), s("Poor inn", 0.1, "day"), s("Modest inn", 0.5, "day"), s("Comfortable inn", 0.8, "day"), s("Wealthy inn", 2, "day"), s("Aristocratic inn", 4, "day")],
  "Food and drink": [
    s("Ale", 0.04, "mug"),
    s("Bread", 0.02, "loaf"),
    s("Cheese", 0.1, "wedge"),
    s("Squalid meal", 0.01, "meal"),
    s("Poor meal", 0.02, "meal"),
    s("Modest meal", 0.1, "meal"),
    s("Comfortable meal", 0.2, "meal"),
    s("Wealthy meal", 0.3, "meal"),
    s("Aristocratic meal", 0.6, "meal"),
    s("Common wine", 0.2, "bottle"),
    s("Fine wine", 10, "bottle"),
  ],
  Travel: [s("Coach between towns", 0.03, "mile"), s("Coach within a city", 0.01, "mile"), s("Road or gate toll", 0.01, "toll"), s("Ship's passage", 0.1, "mile"), s("Hammock on a ship", 0.5, "day"), s("Private cabin on a ship", 2, "day"), s("Ship repair", 20, "HP"), s("Ship repair at a city shipyard", 10, "HP"), s("Stabling", 0.5, "day")],
  Hirelings: [s("Skilled hireling", 2, "day"), s("Untrained hireling", 0.2, "day"), s("Messenger", 0.02, "mile")],
  Spellcasting: [
    s("Cantrip (village or larger)", 30, "casting"),
    s("Level 1 spell (village or larger)", 50, "casting"),
    s("Level 2 spell (village or larger)", 200, "casting"),
    s("Level 3 spell (town or city)", 300, "casting"),
    s("Level 4–5 spell (town or city)", 2000, "casting"),
    s("Level 6–8 spell (city)", 20000, "casting"),
    s("Level 9 spell (city)", 100000, "casting"),
  ],
};
