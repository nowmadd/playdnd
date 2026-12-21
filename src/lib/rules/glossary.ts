// Searchable rules reference: every rule in the SRD 5.2 Rules Glossary and "Playing the Game", restated in short.
// Full wording: docs/srd/08-rules-glossary.md and 01-playing-the-game.md.
// This work includes material from the System Reference Document 5.2 ("SRD 5.2") by Wizards of the Coast LLC,
// available at https://www.dndbeyond.com/srd, licensed under CC-BY-4.0.

import { CONDITIONS } from "./conditions";

export const GLOSSARY_GROUPS = ["Basics", "Actions", "Combat", "Conditions", "Movement", "Senses and light", "Areas and cover", "Hazards", "Damage and healing", "Magic", "Rests", "Social", "Objects"] as const;
export type GlossaryGroup = (typeof GLOSSARY_GROUPS)[number];

export interface GlossaryEntry {
  term: string;
  group: GlossaryGroup;
  text: string;
  /** Rows for rules that come with a small table. */
  rows?: [string, string][];
}

const e = (group: GlossaryGroup, term: string, text: string, rows?: [string, string][]): GlossaryEntry => ({ term, group, text, ...(rows ? { rows } : {}) });

export const GLOSSARY: GlossaryEntry[] = [
  // Basics
  e("Basics", "Ability Check", "A d20 roll plus an ability modifier (and your Proficiency Bonus, if you're proficient) to overcome a challenge."),
  e("Basics", "Ability Score and Modifier", "Six scores: Strength, Dexterity, Constitution, Intelligence, Wisdom and Charisma. Each has a modifier you add to its D20 Tests."),
  e("Basics", "Advantage", "Roll two d20s and use the higher. It never stacks, and one Disadvantage cancels any amount of it."),
  e("Basics", "Disadvantage", "Roll two d20s and use the lower. It never stacks, and one Advantage cancels any amount of it."),
  e("Basics", "Adventure, Campaign and Encounter", "An encounter is one scene (social, exploration or combat). A series of encounters makes an adventure, and a series of adventures makes a campaign."),
  e("Basics", "Alignment", "A broad outline of a creature's ethics: good, evil or neutral, combined with lawful, chaotic or neutral."),
  e("Basics", "Ally", "A member of your party, a friend, someone on your side in a fight, or anyone the DM says is."),
  e("Basics", "Enemy", "A creature that fights you, works to harm you, or that the DM says is your enemy."),
  e("Basics", "Challenge Rating", "How dangerous a monster is for a group of four characters. Above their level it's likely dangerous; below, likely not."),
  e("Basics", "Creature Type", "Every creature has one type. Most characters are Humanoid. Types have no rules of their own, but other rules refer to them: Aberration, Beast, Celestial, Construct, Dragon, Elemental, Fey, Fiend, Giant, Humanoid, Monstrosity, Ooze, Plant, Undead."),
  e("Basics", "Creature, Monster and NPC", "Anyone in the game is a creature, characters included. A monster is any creature the DM runs, friendly ones too. An NPC is a monster with a name and personality."),
  e("Basics", "D20 Test", "Any ability check, attack roll or saving throw. What affects D20 Tests affects all three."),
  e("Basics", "Difficulty Class", "The number an ability check or saving throw has to reach. The DM sets it.", [
    ["5", "Very easy"], ["10", "Easy"], ["15", "Medium"], ["20", "Hard"], ["25", "Very hard"], ["30", "Nearly impossible"],
  ]),
  e("Basics", "Dice", "2d6 means roll two six-sided dice and add them. For d100, roll two d10s as tens and ones (00 and 0 is 100). For d3, roll a d6 and halve it, rounding up. For a percentage chance, roll d100: that number or lower and it happens."),
  e("Basics", "Rerolls", "With Advantage or Disadvantage, a reroll or replacement changes only one of the two dice. You choose which."),
  e("Basics", "Exceptions", "When a specific rule (a feature, spell, item or monster ability) contradicts a general one, the specific rule wins."),
  e("Basics", "Rhythm of Play", "The DM describes the scene, the players say what their characters do, and the DM tells what happens, asking for rolls when the result is uncertain."),
  e("Basics", "Proficiency Bonus", "By level or Challenge Rating. Add it to a roll only once, even if two proficiencies fit. It can be doubled once and halved once at most.", [
    ["Up to 4", "+2"], ["5–8", "+3"], ["9–12", "+4"], ["13–16", "+5"], ["17–20", "+6"], ["21–24", "+7"], ["25–28", "+8"], ["29–30", "+9"],
  ]),
  e("Basics", "Skills with Different Abilities", "The DM may pair a skill with another ability, like Strength (Intimidation) for a show of force: use that ability's modifier and add your Proficiency Bonus if you have the skill."),
  e("Basics", "Tool Proficiency", "Add your Proficiency Bonus to checks that use the tool. If you're also proficient in the skill used for that check, you have Advantage."),
  e("Basics", "Experience Points", "Awarded by the DM for overcoming challenges. Enough of them raises your level."),
  e("Basics", "Expertise", "Doubles your Proficiency Bonus on checks with one skill you're proficient in. It can't apply twice to the same skill."),
  e("Basics", "Heroic Inspiration", "Spend it right after rolling any die to reroll it; you must use the new roll. You can only hold one: a second is lost unless you give it to a player character without one."),
  e("Basics", "Passive Perception", "10 + your Perception bonus, used when you notice things without trying. Advantage on the check adds 5, Disadvantage takes away 5."),
  e("Basics", "Per Day", "Uses per day come back when you finish a Long Rest."),
  e("Basics", "Proficiency", "Lets you add your Proficiency Bonus to D20 Tests with that skill, save, weapon or tool."),
  e("Basics", "Round Down", "Always round fractions down, even one-half or more, unless a rule says otherwise."),
  e("Basics", "Saving Throw", "A roll to resist a threat. You may choose to fail without rolling. A target without the needed ability score fails."),
  e("Basics", "Simultaneous Effects", "When things happen at the same time, whoever's turn it is picks the order."),
  e("Basics", "Size", "Tiny, Small, Medium, Large, Huge or Gargantuan. It decides the space a creature takes up in combat."),
  e("Basics", "Skill", "An area of training tied to an ability check. Proficiency in it adds your Proficiency Bonus."),
  e("Basics", "Stat Block", "A monster's numbers: size, type, AC, Initiative, HP, speeds, abilities, defenses, senses, languages, CR, traits and actions. Where it gives both an average and dice for damage, the DM uses one of them."),
  e("Basics", "Target", "Whatever an attack roll is aimed at, an effect forces to save, or a spell is chosen to affect."),
  e("Basics", "Carrying Capacity", "How much you can carry, and how much you can drag, lift or push. Moving more than you can carry limits your Speed to 5 ft. The Gear page works out your limits.", [
    ["Tiny", "carry Str × 7.5 lb., drag × 15"],
    ["Small, Medium", "carry Str × 15 lb., drag × 30"],
    ["Large", "carry Str × 30 lb., drag × 60"],
    ["Huge", "carry Str × 60 lb., drag × 120"],
    ["Gargantuan", "carry Str × 120 lb., drag × 240"],
  ]),

  // Actions
  e("Actions", "Action", "You take one on your turn: Attack, Dash, Disengage, Dodge, Help, Hide, Influence, Magic, Ready, Search, Study, Utilize, or one a feature gives you."),
  e("Actions", "Bonus Action", "An extra action on your turn, only when a rule gives you one. At most one per turn."),
  e("Actions", "Reaction", "A response to a trigger, on anyone's turn. After one, you can't take another until your next turn starts."),
  e("Actions", "Attack", "Make one attack with a weapon or an Unarmed Strike. With each attack you can also equip or unequip one weapon, before or after it. With several attacks, you can move between them."),
  e("Actions", "Dash", "Gain extra movement this turn equal to your Speed as it is now. You can use a special speed, such as a Fly Speed, instead."),
  e("Actions", "Disengage", "Your movement provokes no Opportunity Attacks for the rest of the turn."),
  e("Actions", "Dodge", "Until your next turn starts, attacks against you have Disadvantage if you can see the attacker, and you have Advantage on Dexterity saves. You lose this if you're Incapacitated or your Speed is 0."),
  e("Actions", "Help", "Either: pick a skill or tool you're proficient with, and one ally close enough gets Advantage on their next check with it. Or: distract an enemy within 5 ft, and the next attack against it by an ally has Advantage. Both end when your next turn starts. You can also use Help to stabilize a creature at 0 HP."),
  e("Actions", "Hide", "Make a DC 15 Dexterity (Stealth) check while Heavily Obscured or behind Three-Quarters or Total Cover, and out of every enemy's sight. On a success you're Invisible while hidden, and your total is the DC to find you with Wisdom (Perception). It ends when you make a sound louder than a whisper, an enemy finds you, you make an attack roll, or you cast a spell with a Verbal component."),
  e("Actions", "Influence", "Urge a monster to do something. If it's willing, it does; if it's strongly against it, it doesn't. If it's hesitant, make a check against DC 15 or its Intelligence score, whichever is higher. After a failure, wait 24 hours before trying the same way again.", [
    ["Deception", "Deceive a monster that understands you"],
    ["Intimidation", "Frighten a monster into it"],
    ["Performance", "Amuse a monster"],
    ["Persuasion", "Persuade a monster that understands you"],
    ["Animal Handling", "Coax a Beast or Monstrosity"],
  ]),
  e("Actions", "Magic", "Cast a spell with a casting time of an action, or use a feature or magic item that needs this action. For casting times of 1 minute or longer, take it every turn and keep Concentration; if that breaks, the spell fails but the slot isn't spent."),
  e("Actions", "Ready", "Choose a trigger you could notice, and an action or a move up to your Speed. When it happens before your next turn, you can use your Reaction to do it, or ignore it. A readied spell must have a casting time of an action: you spend its slot now and hold it with Concentration."),
  e("Actions", "Search", "Make a Wisdom check to notice something that isn't obvious.", [
    ["Insight", "A creature's state of mind"],
    ["Medicine", "An ailment or cause of death"],
    ["Perception", "A hidden creature or object"],
    ["Survival", "Tracks or food"],
  ]),
  e("Actions", "Study", "Make an Intelligence check to recall or work out something important.", [
    ["Arcana", "Spells, magic items, symbols, planes; Aberrations, Constructs, Elementals, Fey, Monstrosities"],
    ["History", "Past events and people, old civilizations, wars; Giants, Humanoids"],
    ["Investigation", "Traps, ciphers, riddles, gadgets"],
    ["Nature", "Terrain, plants, weather; Beasts, Dragons, Oozes, Plants"],
    ["Religion", "Deities, rites, holy symbols, cults; Celestials, Fiends, Undead"],
  ]),
  e("Actions", "Utilize", "Use an object that needs an action. Simple interactions, like drawing a sword as you attack, come with what you're already doing."),

  // Combat
  e("Combat", "Armor Class", "What an attack roll must reach to hit you. The base is 10 + Dexterity modifier; with several ways to work it out, you pick one."),
  e("Combat", "Armor Training", "Without it, body armor gives you Disadvantage on Strength and Dexterity D20 Tests and stops you casting spells, and a Shield gives no AC."),
  e("Combat", "Attack Roll", "A D20 Test to hit with a weapon, an Unarmed Strike or a spell."),
  e("Combat", "Critical Hit", "A 20 on the d20 always hits. Roll all the attack's damage dice twice (extra dice like Sneak Attack too), then add modifiers once. A 1 on the d20 always misses."),
  e("Combat", "Rounds and Turns", "A round is about 6 seconds, and everyone takes one turn in it, from highest Initiative to lowest. The order stays the same every round. The players settle ties among characters; the DM settles the rest."),
  e("Combat", "Your Turn", "Move up to your Speed and take one action, in any order. Talking briefly is free, and so is using one object during your move or action; a second object needs the Utilize action. You can also do nothing: Dodge or Ready are good defaults."),
  e("Combat", "Making an Attack", "Choose a target in range, let the DM settle cover and Advantage or Disadvantage, then roll. On a hit, roll damage."),
  e("Combat", "Ranged Attacks", "With two ranges, attacks beyond the first have Disadvantage, and beyond the second are impossible. You also have Disadvantage within 5 ft of an enemy who can see you and isn't Incapacitated."),
  e("Combat", "Unseen Attackers and Targets", "Disadvantage against a target you can't see; Advantage against one that can't see you. If you guess the wrong place, you miss. Attacking from hiding gives away where you are, hit or miss."),
  e("Combat", "Mounted Combat", "A willing creature at least one size larger than you can be a mount. Mounting or dismounting costs half your Speed. A trained mount you control moves on your turn and can only Dash, Disengage or Dodge; an independent one acts on its own. If it's moved against its will, or either of you is knocked Prone, make a DC 10 Dexterity save or fall off, Prone."),
  e("Combat", "Underwater Combat", "Without a Swim Speed, melee weapon attacks have Disadvantage unless the weapon deals Piercing damage. Ranged weapon attacks have Disadvantage and miss beyond normal range. Everything underwater has Resistance to Fire damage."),
  e("Combat", "Ending Combat", "When one side is killed, knocked out, surrenders or flees, or both sides agree to stop."),
  e("Combat", "Grappling", "You need a free hand for each creature you grapple, and that hand can't target anyone else. The target can use an action to escape with Athletics or Acrobatics against your escape DC. It also ends if you're Incapacitated, the target gets out of range, or you let go (no action)."),
  e("Combat", "Improvised Weapons", "No Proficiency Bonus to hit, 1d4 damage of a fitting type, thrown range 20/60 ft. Also used when you misuse a real weapon, like hitting with a bow. The DM may treat an object as the weapon it resembles."),
  e("Combat", "Initiative", "A Dexterity check that sets the order of turns. Instead of rolling, the DM can use scores: 10 + your modifier, +5 with Advantage, −5 with Disadvantage."),
  e("Combat", "Knocking Out a Creature", "When a melee attack of yours would drop a creature to 0 HP, you can leave it at 1 HP instead. It's Unconscious and starts a Short Rest. It wakes at the end of that rest, or sooner when it regains HP or when someone uses an action for first aid (DC 10 Wisdom (Medicine))."),
  e("Combat", "Opportunity Attacks", "When a creature you can see leaves your reach by moving or with an action, Bonus Action or Reaction, use your Reaction for one melee attack against it, just before it leaves. Teleporting, Disengaging, or being moved without using your own movement or actions doesn't provoke one."),
  e("Combat", "Reach", "5 ft, unless a rule says otherwise."),
  e("Combat", "Surprise", "If combat catches you unawares, you have Disadvantage on your Initiative roll."),
  e("Combat", "Unarmed Strike", "Against a target within 5 ft, choose one. Damage: attack with Strength + Proficiency Bonus for 1 + Strength modifier Bludgeoning. Grapple or Shove: the target makes a Strength or Dexterity save (its choice) against DC 8 + Strength modifier + Proficiency Bonus. It can be at most one size larger than you. A shove pushes it 5 ft or knocks it Prone."),
  e("Combat", "Weapon and Weapon Attack", "A weapon is anything in the Simple or Martial categories. A weapon attack is an attack roll made with one."),

  // Conditions (from the same data the sheet uses)
  e("Conditions", "Condition", "A temporary state. You either have a condition or you don't: it never stacks, except Exhaustion."),
  ...CONDITIONS.map((c) => e("Conditions", c.name, c.summary)),

  // Movement
  e("Movement", "Speed", "How far you can move on your turn. With several speeds you can switch as you move: subtract what you've already moved from the new speed. Whatever changes your Speed changes your special speeds by the same amount."),
  e("Movement", "Breaking Up Your Move", "Use part of your movement before an action, Bonus Action or Reaction, and the rest after it."),
  e("Movement", "Dropping Prone", "On your turn, drop Prone for free, unless your Speed is 0."),
  e("Movement", "Moving Around Creatures", "You can pass through the space of an ally, an Incapacitated or Tiny creature, or one two sizes larger or smaller than you. Other creatures' spaces are Difficult Terrain unless they're Tiny or your ally. You can't choose to stop in someone's space; if you end a turn there, you're Prone unless you're Tiny or larger than them."),
  e("Movement", "Creature Size and Space", "The space a creature controls in combat.", [
    ["Tiny", "2½ ft, 4 to a square"], ["Small, Medium", "5 ft, 1 square"], ["Large", "10 ft, 2 by 2 squares"], ["Huge", "15 ft, 3 by 3 squares"], ["Gargantuan", "20 ft, 4 by 4 squares"],
  ]),
  e("Movement", "Playing on a Grid", "A square is 5 ft. Entering one costs 1 square of movement, diagonals too, or 2 in Difficult Terrain. You can't cut the corner of a wall or anything that fills its space. Count range from a square next to one creature to the other's space, by the shortest route."),
  e("Movement", "Travel Pace", "How far a group goes outside combat. Mounts can double it for 1 hour, then need a rest. In a boat or ship you go at the vessel's speed.", [
    ["Fast", "400 ft a minute, 4 miles an hour, 30 a day; Disadvantage on Perception, Survival and Stealth"],
    ["Normal", "300 ft, 3 miles, 24 miles; Disadvantage on Stealth"],
    ["Slow", "200 ft, 2 miles, 18 miles; Advantage on Perception and Survival"],
  ]),
  e("Movement", "Marching Order", "Decide who walks where: it settles who trips the trap, spots the ambush and is closest when a fight starts. Change it any time outside combat."),
  e("Movement", "Burrow Speed", "Move through sand, earth, mud or ice, but not solid rock unless a trait allows it."),
  e("Movement", "Climbing", "Each foot costs 1 extra foot (2 extra in Difficult Terrain), unless you use a Climb Speed. The DM may ask for a DC 15 Strength (Athletics) check on slippery surfaces."),
  e("Movement", "Crawling", "Each foot costs 1 extra foot (2 extra in Difficult Terrain)."),
  e("Movement", "Difficult Terrain", "Each foot costs 1 extra foot; it doesn't stack. Examples: another creature's space (unless it's Tiny or your ally), furniture your size or larger, snow, ice, rubble, undergrowth, liquid from shin to waist deep, openings one size too small, slopes of 20 degrees or more."),
  e("Movement", "Flying", "You fall if you become Incapacitated or Prone, or your Fly Speed drops to 0, unless you can hover."),
  e("Movement", "Hover", "Keeps you in the air when a flying creature would otherwise fall."),
  e("Movement", "Long Jump", "Up to your Strength score in feet after moving 10 ft, or half that standing. Each foot costs movement. Landing in Difficult Terrain needs a DC 10 Dexterity (Acrobatics) check or you're Prone. The DM may ask for DC 10 Strength (Athletics) to clear a low obstacle."),
  e("Movement", "High Jump", "3 + your Strength modifier in feet after moving 10 ft, or half that standing. Each foot costs movement. You can reach the height of the jump plus 1½ times your height."),
  e("Movement", "Swimming", "Each foot costs 1 extra foot (2 extra in Difficult Terrain), unless you use a Swim Speed. Rough water may need a DC 15 Strength (Athletics) check."),
  e("Movement", "Occupied Space", "A space with a creature in it, or one completely filled by objects. Any other space is unoccupied."),
  e("Movement", "Teleportation", "You vanish and appear elsewhere without crossing the space between. It uses no movement and never provokes Opportunity Attacks. Your gear comes with you; creatures you touch don't, unless the effect says so. If the spot is taken, you land in the nearest free space you choose."),

  // Senses and light
  e("Senses and light", "Bright Light", "You see normally: daylight, even on a gloomy day, and the area close to a torch, lantern or fire."),
  e("Senses and light", "Dim Light", "Makes an area Lightly Obscured: twilight, dawn, a full moon, the edge of a torch's light."),
  e("Senses and light", "Darkness", "Makes an area Heavily Obscured: most nights outdoors, an unlit dungeon, magical Darkness."),
  e("Senses and light", "Lightly Obscured", "Disadvantage on Wisdom (Perception) checks to see something there. Dim Light, patchy fog and light foliage do this."),
  e("Senses and light", "Heavily Obscured", "You count as Blinded when trying to see something there. Darkness, heavy fog and dense foliage do this."),
  e("Senses and light", "Blindsight", "Within its range you see without eyes: even when Blinded, in Darkness, or when something is Invisible. Total Cover still blocks it."),
  e("Senses and light", "Darkvision", "Within its range, Dim Light counts as Bright Light and Darkness as Dim Light. In that Darkness you see only shades of gray."),
  e("Senses and light", "Tremorsense", "Pinpoints creatures and moving objects within range that touch the same surface or liquid as you. It isn't sight, and it can't find anything in the air."),
  e("Senses and light", "Truesight", "Within its range you see in any Darkness, see Invisible things, see through visual illusions (and pass saves against them), see the true form of anything changed by magic, and see into the Ethereal Plane."),

  // Areas and cover
  e("Areas and cover", "Cover", "It counts only when the attack comes from the other side of it, and only the best cover counts.", [
    ["Half", "+2 to AC and Dexterity saves; a creature, or an object covering half of you"],
    ["Three-Quarters", "+5 to AC and Dexterity saves; an object covering three-quarters of you"],
    ["Total", "Can't be targeted directly; an object covering all of you"],
  ]),
  e("Areas and cover", "Area of Effect", "Starts at a point of origin and spreads in straight lines. Total Cover blocks a line, and what no line reaches isn't affected. If you aim at a point you can't see and something is in the way, it starts on your side of the obstacle."),
  e("Areas and cover", "Cone", "Spreads from its point; its width anywhere equals the distance from the point. The point itself isn't included unless you want it to be."),
  e("Areas and cover", "Cube", "Its point of origin is anywhere on one face. The size is the length of a side. The point isn't included unless you want it to be."),
  e("Areas and cover", "Cylinder", "Its point of origin is the center of the top or bottom circle, and is included."),
  e("Areas and cover", "Emanation", "Spreads from a creature or object in every direction and moves with it, unless it's instantaneous or stationary. The origin isn't included unless you want it to be."),
  e("Areas and cover", "Line", "A straight path with a length and a width. The point of origin isn't included unless you want it to be."),
  e("Areas and cover", "Sphere", "Spreads from its point to its radius in every direction. The point is included."),

  // Hazards
  e("Hazards", "Hazard", "A danger in the environment: Burning, Dehydration, Falling, Malnutrition and Suffocation."),
  e("Hazards", "Burning", "1d4 Fire damage at the start of each of your turns. Use an action to drop Prone and roll it out; being doused, submerged or smothered also ends it."),
  e("Hazards", "Falling", "1d6 Bludgeoning damage per 10 ft, up to 20d6, and you land Prone unless you take no damage. Falling into liquid, use your Reaction for a DC 15 Strength (Athletics) or Dexterity (Acrobatics) check to halve the damage."),
  e("Hazards", "Suffocation", "You can hold your breath for 1 + Constitution modifier minutes (at least 30 seconds). After that, or when choking, gain 1 Exhaustion level at the end of each of your turns. Those levels go when you can breathe again."),
  e("Hazards", "Dehydration", "Drinking less than half your daily water gives 1 Exhaustion level at the day's end. It can't be removed until you drink a full day's water.", [
    ["Tiny", "¼ gallon"], ["Small, Medium", "1 gallon"], ["Large", "4 gallons"], ["Huge", "16 gallons"], ["Gargantuan", "64 gallons"],
  ]),
  e("Hazards", "Malnutrition", "Eating less than half your daily food: DC 10 Constitution save or 1 Exhaustion level at the day's end. Eating nothing: 1 level at the end of the fifth day and every day after. It can't be removed until you eat a full day's food.", [
    ["Tiny", "¼ pound"], ["Small, Medium", "1 pound"], ["Large", "4 pounds"], ["Huge", "16 pounds"], ["Gargantuan", "64 pounds"],
  ]),

  // Damage and healing
  e("Damage and healing", "Hit Points", "How hard you are to defeat. Never above your maximum, never below 0."),
  e("Damage and healing", "Bloodied", "Half your Hit Points or fewer remaining."),
  e("Damage and healing", "Damage Roll", "The dice, plus modifiers, that an attack or effect deals. A weapon adds the same ability modifier as its attack roll, unless its damage is a fixed number like the Blowgun's. It can be 0, never less. An effect that makes several targets save at once rolls damage once for all."),
  e("Damage and healing", "Order of Damage Changes", "First bonuses, penalties and multipliers, then Resistance, then Vulnerability."),
  e("Damage and healing", "Half Damage", "When a successful save halves damage, take half of what a failure would deal, rounded down."),
  e("Damage and healing", "Instant Death", "A character dies outright if damage left after reaching 0 HP is at least their Hit Point maximum, or if that maximum drops to 0. Monsters usually die at 0 HP."),
  e("Damage and healing", "Stabilizing a Creature", "Use the Help action on a creature at 0 HP and pass a DC 10 Wisdom (Medicine) check. It's Stable: still Unconscious, but no more Death Saving Throws unless it takes damage. Without healing it regains 1 HP after 1d4 hours."),
  e("Damage and healing", "Damage Types", "No rules of their own, but Resistance, Vulnerability and Immunity depend on them.", [
    ["Acid", "Corrosive liquid, digestive enzymes"], ["Bludgeoning", "Blunt objects, crushing, falls"], ["Cold", "Freezing water, icy blasts"],
    ["Fire", "Flames, unbearable heat"], ["Force", "Pure magical energy"], ["Lightning", "Electricity"], ["Necrotic", "Life-draining energy"],
    ["Piercing", "Fangs, sharp points"], ["Poison", "Venom, toxic gas"], ["Psychic", "Energy that hurts the mind"], ["Radiant", "Holy energy, searing light"],
    ["Slashing", "Claws, blades"], ["Thunder", "Concussive sound"],
  ]),
  e("Damage and healing", "Resistance", "Halves damage of that type, rounded down. Counts once."),
  e("Damage and healing", "Vulnerability", "Doubles damage of that type. Counts once."),
  e("Damage and healing", "Immunity", "That damage type or condition doesn't affect you at all."),
  e("Damage and healing", "Damage Threshold", "Damage below the threshold does nothing. A single hit that reaches it deals its full damage."),
  e("Damage and healing", "Healing", "Gives back Hit Points, up to your maximum."),
  e("Damage and healing", "Temporary Hit Points", "A buffer lost before your real Hit Points. They don't stack: keep the old amount or take the new one. They aren't healing, and don't wake you at 0 HP. They last until used up or a Long Rest."),
  e("Damage and healing", "Hit Point Dice", "Spent on a Short Rest to heal. They also set your Hit Point maximum."),
  e("Damage and healing", "Death Saving Throw", "Roll one when you start your turn at 0 HP: 10 or higher succeeds. Three successes make you Stable, three failures kill you. A 1 counts as two failures; a 20 gives you 1 HP."),
  e("Damage and healing", "Stable", "At 0 HP, but no longer making Death Saving Throws."),
  e("Damage and healing", "Dead", "No Hit Points, and no healing until magic revives you; your spirit knows who calls and may refuse. You return with ongoing conditions and curses, 1 Exhaustion level fewer, and no Attunements."),

  // Magic
  e("Magic", "Attunement", "The bond some magic items need. At most three items at a time."),
  e("Magic", "Cantrip", "A level 0 spell. It needs no slot."),
  e("Magic", "Concentration", "Keeps some effects going. You can end it at any time. It ends when you start another effect that needs it, when you're Incapacitated or die, or when you fail a Constitution save after taking damage: DC 10 or half the damage, whichever is higher, up to 30."),
  e("Magic", "Curses", "The effect says what the curse does. Remove Curse, Greater Restoration or other magic that says so ends it."),
  e("Magic", "Illusions", "They have no weight or substance, but seem to fit the world: a visual one casts shadows, a sound echoes. The effect says which senses it fools."),
  e("Magic", "Magical Effect", "Anything made by a spell, a magic item, or something a rule calls magical."),
  e("Magic", "Possession", "The effect says how it works. Protection from Evil and Good can prevent it; Dispel Evil and Good can end it."),
  e("Magic", "Ritual", "Cast a prepared Ritual spell in 10 extra minutes without a slot. It can't be cast at a higher level."),
  e("Magic", "Shape-Shifting", "Conditions, spells and curses on you carry over between forms unless the effect says otherwise. You return to your true form if you die."),
  e("Magic", "Spell and Spell Attack", "A spell is a magical effect with a level, school and casting rules. A spell attack is an attack roll made as part of one."),
  e("Magic", "Spellcasting Focus", "Replaces Material components that have no cost and aren't used up."),
  e("Magic", "Telepathy", "Speak mind to mind within range, seen or not, with a creature that knows a language. No shared language needed. Only the telepath can start it, one creature at a time, and it breaks if either is Incapacitated or out of range."),

  // Rests
  e("Rests", "Short Rest", "1 hour of light activity; you need at least 1 HP to start. Spend Hit Dice to heal, and get back Short Rest features. Rolling Initiative, taking damage or casting a spell other than a cantrip stops it, and then it gives nothing."),
  e("Rests", "Long Rest", "8 hours, at least 6 asleep and at most 2 of light activity; you need at least 1 HP to start. You regain all HP and Hit Dice, reduced scores and maximum HP return, Exhaustion drops by 1, and features recharge. Initiative, damage, a spell other than a cantrip or 1 hour of exertion interrupts it: resume it with 1 extra hour per interruption, or take a Short Rest's benefits if you had rested at least 1 hour. Wait 16 hours before the next."),

  // Social
  e("Social", "Attitude", "How a monster feels about a character: Friendly, Indifferent (the default) or Hostile."),
  e("Social", "Friendly", "You have Advantage on checks to influence it."),
  e("Social", "Indifferent", "It has no wish to help or hinder you. Influence checks are normal."),
  e("Social", "Hostile", "You have Disadvantage on checks to influence it."),

  // Objects
  e("Objects", "Object", "A single nonliving thing. A building is many objects."),
  e("Objects", "Finding Hidden Objects", "Say where you search, then make a Wisdom (Perception) check. Searching in the wrong place finds nothing, whatever you roll."),
  e("Objects", "Breaking Objects: Armor Class", "Attack an object to break it. Objects are immune to Poison and Psychic damage, fail every save, and the DM may make some damage types work better or worse. A very fragile one may break without a roll.", [
    ["11", "Cloth, paper, rope"], ["13", "Crystal, glass, ice"], ["15", "Wood"], ["17", "Stone"], ["19", "Iron, steel"], ["21", "Mithral"], ["23", "Adamantine"],
  ]),
  e("Objects", "Breaking Objects: Hit Points", "Destroyed at 0 HP. Split anything Huge or bigger into sections with their own HP.", [
    ["Tiny (bottle, lock)", "fragile 2 (1d4), resilient 5 (2d4)"],
    ["Small (chest, lute)", "fragile 3 (1d6), resilient 10 (3d6)"],
    ["Medium (barrel, chandelier)", "fragile 4 (1d8), resilient 18 (4d8)"],
    ["Large (cart, dining table)", "fragile 5 (1d10), resilient 27 (5d10)"],
  ]),
];

/** Entries matching every word of the search; ones whose name matches come first. */
export function searchGlossary(query: string, group?: GlossaryGroup): GlossaryEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = (g: GlossaryEntry) => [g.term, g.text, ...(g.rows ?? []).flat()].join(" ").toLowerCase();
  const named = (g: GlossaryEntry) => (words.length && words.every((w) => g.term.toLowerCase().includes(w)) ? 0 : 1);
  return GLOSSARY.filter((g) => (!group || g.group === group) && words.every((w) => hay(g).includes(w))).sort((a, b) => named(a) - named(b) || a.term.localeCompare(b.term));
}

export const glossaryEntry = (term: string) => GLOSSARY.find((g) => g.term === term);
