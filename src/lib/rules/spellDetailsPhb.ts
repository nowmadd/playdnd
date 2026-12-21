// Rules for the 2024 Player's Handbook spells that aren't in the SRD, described in our own words.
// Written from general knowledge of the rules: check a spell against the book when a detail matters.

import type { SpellDetails } from "./spellDetails";

const AFTER_MELEE = "Bonus Action, right after you hit a target with a Melee weapon or an Unarmed Strike";
const SPIRIT =
  "The spirit appears in an unoccupied space you can see within range, and vanishes at 0 Hit Points or when the spell ends. It's an ally to you and your allies, shares your Initiative and acts right after you. It obeys your spoken commands (no action needed); without any, it Dodges and moves only to avoid danger.";
const SLOT_LEVEL = "Use the slot's level as the spell's level in the stat block.";
const STRIKES = "**Multiattack.** It makes a number of attacks equal to half the spell's level (round down). Its attack bonus is your spell attack modifier.";
const stats = (title: string, rows: [string, string][]) => ({ title, rows: [["Detail", "Value"], ...rows] });
const cantrip = (die: string) => `The damage increases by 1${die} at character levels 5 (2${die}), 11 (3${die}) and 17 (4${die}).`;

export const PHB_SPELL_DETAILS: Record<string, SpellDetails> = {
  // Cantrips
  "blade-ward": { text: ["Until the spell ends, any creature that makes an attack roll against you subtracts 1d4 from the roll."] },
  friends: {
    material: "some makeup",
    text: [
      "One creature you can see within range makes a Wisdom save or has the Charmed condition for the duration. It succeeds automatically if it isn't a Humanoid, if you're fighting it, or if you've cast this spell on it in the past 24 hours.",
      "The spell ends early if the target takes damage, or if you make an attack roll, deal damage or force anyone to make a saving throw. When it ends, the target knows you Charmed it.",
    ],
  },
  "mind-sliver": { text: ["One creature you can see within range makes an Intelligence save. On a failure, it takes 1d6 Psychic damage and subtracts 1d4 from the next saving throw it makes before the end of your next turn."], higher: cantrip("d6") },
  "thorn-whip": { material: "the stem of a plant with thorns", text: ["Make a melee spell attack against a creature within range with a vine-like whip. On a hit, it takes 1d6 Piercing damage, and if it's Large or smaller, you can pull it up to 10 feet closer to you."], higher: cantrip("d6") },
  thunderclap: { text: ["Every creature in a 5-foot Emanation from you makes a Constitution save or takes 1d6 Thunder damage. The sound can be heard up to 100 feet away."], higher: cantrip("d6") },
  "toll-the-dead": { text: ["One creature you can see within range makes a Wisdom save or takes 1d8 Necrotic damage. The damage is 1d12 instead if the target is missing any of its Hit Points."], higher: "The damage increases by one die at character levels 5 (2d8 or 2d12), 11 (3d8 or 3d12) and 17 (4d8 or 4d12)." },
  "word-of-radiance": { material: "a sunburst token", text: ["Each creature of your choice that you can see in a 5-foot Emanation from you makes a Constitution save or takes 1d6 Radiant damage."], higher: cantrip("d6") },

  // Level 1
  "armor-of-agathys": { material: "a shard of blue glass", text: ["You gain 5 Temporary Hit Points. If a creature hits you with a melee attack roll before the spell ends, it takes 5 Cold damage. The spell ends early once you have no Temporary Hit Points."], higher: "The Temporary Hit Points and the Cold damage each increase by 5 for each slot level above 1." },
  "arms-of-hadar": { text: ["Each creature in a 10-foot Emanation from you makes a Strength save. On a failure, it takes 2d6 Necrotic damage and can't take Reactions until the start of its next turn. On a success, it takes half as much damage only."], higher: "The damage increases by 1d6 for each slot level above 1." },
  "compelled-duel": {
    text: [
      "One creature you can see within range makes a Wisdom save. On a failure, for the duration it has Disadvantage on attack rolls against creatures other than you, and it can't willingly move to a space more than 30 feet from you.",
      "The spell ends early if you make an attack roll against another creature, if you cast a spell on an enemy other than the target, if an ally of yours damages the target, or if you end your turn more than 30 feet from it.",
    ],
  },
  "hail-of-thorns": { castingTime: "Bonus Action, right after you hit a creature with a Ranged weapon", text: ["The target of the attack and each creature within 5 feet of it make a Dexterity save, taking 1d10 Piercing damage on a failure or half as much on a success."], higher: "The damage increases by 1d10 for each slot level above 1." },
  "thunderous-smite": { castingTime: AFTER_MELEE, text: ["The strike rings with thunder audible within 300 feet, and the target takes an extra 2d6 Thunder damage from the attack. If it's a creature, it makes a Strength save or is pushed 10 feet away from you and has the Prone condition."], higher: "The damage increases by 1d6 for each slot level above 1." },
  "witch-bolt": { material: "a twig struck by lightning", text: ["Make a ranged spell attack against a creature within range. On a hit, it takes 2d12 Lightning damage.", "On each of your later turns, you can take a Bonus Action to deal 1d12 Lightning damage to the target automatically, even if the first attack missed. The spell ends if the target is ever outside its range or has Total Cover from you."], higher: "The initial damage increases by 1d12 for each slot level above 1." },
  "wrathful-smite": { castingTime: AFTER_MELEE, text: ["The target takes an extra 1d6 Necrotic damage from the attack, and it makes a Wisdom save or has the Frightened condition until the spell ends. It repeats the save at the end of each of its turns, ending the spell on a success."], higher: "The damage increases by 1d6 for each slot level above 1." },

  // Level 2
  "arcane-vigor": { text: ["Roll one or two of your unexpended Hit Point Dice. You regain Hit Points equal to the total plus your spellcasting ability modifier, and those dice are spent."], higher: "You can roll one more unexpended Hit Die for each slot level above 2." },
  "beast-sense": { text: ["You touch a willing Beast. For the duration, you can perceive through its senses as well as your own, and you gain the benefit of any special senses it has."] },
  "cloud-of-daggers": { material: "a sliver of glass", text: ["Spinning daggers fill a 5-foot Cube centered on a point within range. A creature takes 4d4 Slashing damage when it enters the Cube or ends its turn there, or when the Cube moves into its space. A creature takes this damage only once per turn.", "On your later turns, you can take a Magic action to teleport the Cube up to 30 feet."], higher: "The damage increases by 2d4 for each slot level above 2." },
  "cordon-of-arrows": { material: "four or more arrows or bolts", text: ["Touch up to four nonmagical Arrows or Bolts and plant them in the ground in your space. Until the spell ends, whenever a creature other than you comes within 30 feet of the ammunition for the first time on a turn or ends its turn there, one piece flies at it. The creature makes a Dexterity save or takes 2d4 Piercing damage. That piece is then destroyed, and the spell ends when none are left.", "When you cast the spell, you can name creatures it ignores."], higher: "You can affect two more pieces of ammunition for each slot level above 2." },
  "crown-of-madness": { text: ["One creature you can see within range makes a Wisdom save or has the Charmed condition for the duration. It succeeds automatically if it isn't a Humanoid.", "On each of its turns, before moving, the target must use its action to make a melee attack against a creature other than itself that you choose mentally. It acts normally if you choose no one or if no creature is within its reach. It repeats the save at the end of each of its turns, ending the spell on a success.", "On your later turns, you must take a Magic action to keep control of the target, or the spell ends."] },
  "summon-beast": {
    material: "a feather, tuft of fur, and fish tail inside a gilded acorn worth 200+ GP",
    text: ["You call a Bestial Spirit and choose Air, Land or Water, which sets some of its traits.", SPIRIT,
      stats("Bestial Spirit (Small Beast)", [["AC", "11 + the spell's level"], ["HP", "20 (Air) or 30 (Land and Water), + 5 for each spell level above 2"], ["Speed", "30 ft.; Climb 30 ft. (Land), Fly 60 ft. (Air), Swim 30 ft. (Water)"]]),
      "**Flyby (Air Only).** It doesn't provoke Opportunity Attacks when it flies out of an enemy's reach.", "**Pack Tactics (Land and Water Only).** It has Advantage on an attack roll if one of its allies is within 5 feet of the target and isn't Incapacitated.", "**Water Breathing (Water Only).** It can breathe only underwater.",
      STRIKES, "**Rend.** Melee attack, reach 5 ft. Hit: 1d8 + 4 + the spell's level Piercing damage."],
    higher: SLOT_LEVEL,
  },

  // Level 3
  "aura-of-vitality": { text: ["A 30-foot Emanation surrounds you for the duration. When you create it, and at the start of each of your turns while it lasts, you can restore 2d6 Hit Points to one creature in it."] },
  "blinding-smite": { castingTime: AFTER_MELEE, text: ["The target takes an extra 3d8 Radiant damage from the attack and has the Blinded condition until the spell ends. At the end of each of its turns, it makes a Constitution save, ending the spell on a success."], higher: "The damage increases by 1d8 for each slot level above 3." },
  "conjure-barrage": { material: "a Melee or Ranged weapon worth 1+ CP", text: ["You fill a 60-foot Cone with spectral copies of the weapon. Each creature of your choice in it makes a Dexterity save, taking 5d8 Force damage on a failure or half as much on a success."], higher: "The damage increases by 1d8 for each slot level above 3." },
  "crusaders-mantle": { text: ["A 30-foot Emanation surrounds you for the duration. While in it, you and your allies each deal an extra 1d4 Radiant damage when you hit with a weapon or an Unarmed Strike."] },
  "elemental-weapon": { text: ["Touch a nonmagical weapon and choose Acid, Cold, Fire, Lightning or Thunder. For the duration, it's a magic weapon with a +1 bonus to attack rolls, and it deals an extra 1d4 damage of that type on a hit."], higher: "With a level 5 or 6 slot, the bonus is +2 and the extra damage 2d4. With a level 7+ slot, they are +3 and 3d4." },
  "feign-death": { material: "a pinch of graveyard dirt", text: ["You touch a willing creature, which appears dead to every outward check and to magic that tests its state. For the duration, it has the Blinded and Incapacitated conditions and its Speed is 0.", "It also has Resistance to all damage except Psychic, and Immunity to the Poisoned condition."] },
  "hunger-of-hadar": { material: "a pickled tentacle", text: ["You open a 20-foot-radius Sphere of cold blackness centered on a point within range. It's Darkness that no light, magical or not, can brighten; creatures fully inside have the Blinded condition, and the area is Difficult Terrain.", "A creature that starts its turn there takes 2d6 Cold damage. A creature that ends its turn there makes a Dexterity save or takes 2d6 Acid damage."], higher: "The Cold or Acid damage (your choice) increases by 1d6 for each slot level above 3." },
  "lightning-arrow": { castingTime: "Bonus Action, right after you hit or miss a target with a ranged weapon attack", text: ["The weapon or ammunition turns into lightning. Instead of the attack's normal damage, the target takes 4d8 Lightning damage on a hit, or half as much on a miss.", "Each creature within 10 feet of the target then makes a Dexterity save, taking 2d8 Lightning damage on a failure or half as much on a success."], higher: "Both damage rolls increase by 1d8 for each slot level above 3." },
  "summon-fey": {
    material: "a gilded flower worth 300+ GP",
    text: ["You call a Fey Spirit and choose its mood: Fuming, Mirthful or Tricksy.", SPIRIT,
      stats("Fey Spirit (Small Fey)", [["AC", "12 + the spell's level"], ["HP", "30 + 10 for each spell level above 3"], ["Speed", "30 ft., Fly 30 ft."]]),
      STRIKES, "**Fey Blade.** Melee attack, reach 5 ft. Hit: 2d6 + 3 + the spell's level Force damage.",
      "**Fey Step.** Bonus Action: it teleports up to 30 feet, then its mood takes effect.", "**Fuming.** It has Advantage on its next attack roll before the end of this turn.", "**Mirthful.** One creature within 10 feet that it can see makes a Wisdom save (your spell save DC) or is Charmed by you and the spirit for 1 minute or until it takes damage.", "**Tricksy.** It fills a 10-foot Cube within 5 feet of it with magical Darkness until the end of its next turn."],
    higher: SLOT_LEVEL,
  },
  "summon-undead": {
    material: "a gilded skull worth 300+ GP",
    text: ["You call an Undead Spirit and choose its form: Ghostly, Putrid or Skeletal.", SPIRIT,
      stats("Undead Spirit (Medium Undead)", [["AC", "11 + the spell's level"], ["HP", "30 (Ghostly and Putrid) or 20 (Skeletal), + 10 for each spell level above 3"], ["Speed", "30 ft.; Fly 40 ft., hover (Ghostly)"]]),
      "**Festering Aura (Putrid Only).** A creature other than you that starts its turn within 5 feet of the spirit makes a Constitution save (your spell save DC) or is Poisoned until the start of its next turn.", "**Incorporeal Passage (Ghostly Only).** It can move through creatures and objects as Difficult Terrain.",
      STRIKES, "**Deathly Touch (Ghostly Only).** Melee attack, reach 5 ft. Hit: 1d8 + 3 + the spell's level Necrotic damage, and the target makes a Wisdom save (your spell save DC) or is Frightened until the end of its next turn.", "**Grave Bolt (Skeletal Only).** Ranged attack, 150 ft. Hit: 2d4 + 3 + the spell's level Necrotic damage.", "**Rotting Claw (Putrid Only).** Melee attack, reach 5 ft. Hit: 1d6 + 3 + the spell's level Slashing damage. A Poisoned target makes a Constitution save (your spell save DC) or is Paralyzed until the end of its next turn."],
    higher: SLOT_LEVEL,
  },

  // Level 4
  "aura-of-purity": { text: ["A 30-foot Emanation surrounds you for the duration. While in it, you and your allies have Resistance to Poison damage, and Advantage on saves to avoid or end the Blinded, Charmed, Deafened, Frightened, Paralyzed, Poisoned and Stunned conditions."] },
  "fount-of-moonlight": { text: ["You shed Bright Light in a 20-foot radius and Dim Light 20 feet beyond it. For the duration, you have Resistance to Radiant damage and your melee attacks deal an extra 2d6 Radiant damage on a hit.", "Right after you take damage from a creature you can see within 60 feet, you can take a Reaction: that creature makes a Constitution save or has the Blinded condition until the end of your next turn."] },
  "grasping-vine": { text: ["A vine sprouts from a surface in an unoccupied space you can see within range. Make a melee spell attack against a creature within 30 feet of the vine. On a hit, the target takes 4d8 Bludgeoning damage and is pulled up to 30 feet toward the vine. If it's Huge or smaller, it also has the Grappled condition (escape DC equal to your spell save DC).", "The vine can grapple one creature at a time, and you can make it release that creature (no action needed). As a Bonus Action on your later turns, you can repeat the attack against a creature within 30 feet of the vine."], higher: "The vine can grapple one more creature for each slot level above 4." },
  "staggering-smite": { castingTime: AFTER_MELEE, text: ["The target takes an extra 4d6 Psychic damage from the attack, and it makes a Wisdom save or has the Stunned condition until the end of your next turn."], higher: "The damage increases by 1d6 for each slot level above 4." },
  "summon-aberration": {
    material: "a pickled tentacle and an eyeball in a platinum-inlaid vial worth 400+ GP",
    text: ["You call an Aberrant Spirit and choose its form: Beholderkin, Mind Flayer or Slaad.", SPIRIT,
      stats("Aberrant Spirit (Medium Aberration)", [["AC", "11 + the spell's level"], ["HP", "40 + 10 for each spell level above 4"], ["Speed", "30 ft.; Fly 30 ft., hover (Beholderkin)"]]),
      "**Regeneration (Slaad Only).** It regains 5 Hit Points at the start of its turn if it has at least 1.", "**Whispering Aura (Mind Flayer Only).** At the start of its turn, each creature within 5 feet makes a Wisdom save (your spell save DC) or takes 2d6 Psychic damage, if the spirit isn't Incapacitated.",
      STRIKES, "**Claw (Slaad Only).** Melee attack, reach 5 ft. Hit: 1d10 + 3 + the spell's level Slashing damage, and the target can't regain Hit Points until the start of the spirit's next turn.", "**Eye Ray (Beholderkin Only).** Ranged attack, 150 ft. Hit: 1d8 + 3 + the spell's level Psychic damage.", "**Psychic Slam (Mind Flayer Only).** Melee attack, reach 5 ft. Hit: 1d8 + 3 + the spell's level Psychic damage."],
    higher: SLOT_LEVEL,
  },
  "summon-construct": {
    material: "a lockbox worth 400+ GP",
    text: ["You call a Construct Spirit and choose its material: Clay, Metal or Stone.", SPIRIT,
      stats("Construct Spirit (Medium Construct)", [["AC", "13 + the spell's level"], ["HP", "40 + 15 for each spell level above 4"], ["Speed", "30 ft."]]),
      "**Heated Body (Metal Only).** A creature that hits it with a melee attack, or that starts its turn grappling it, takes 1d10 Fire damage.", "**Stony Lethargy (Stone Only).** When a creature starts its turn within 10 feet of it, the spirit can target it. The creature makes a Wisdom save (your spell save DC) or can't make Opportunity Attacks and has its Speed halved until the start of its next turn.",
      STRIKES, "**Slam.** Melee attack, reach 5 ft. Hit: 1d8 + 4 + the spell's level Bludgeoning damage.", "**Berserk Lashing (Clay Only).** Reaction, when it takes damage from a creature: it makes a Slam attack against that creature if possible, or moves up to half its Speed toward it without provoking Opportunity Attacks."],
    higher: SLOT_LEVEL,
  },
  "summon-elemental": {
    material: "air, a pebble, ash, and water inside a gold-inlaid vial worth 400+ GP",
    text: ["You call an Elemental Spirit and choose its element: Air, Earth, Fire or Water.", SPIRIT,
      stats("Elemental Spirit (Medium Elemental)", [["AC", "11 + the spell's level"], ["HP", "50 + 10 for each spell level above 4"], ["Speed", "40 ft.; Burrow 40 ft. (Earth), Fly 40 ft., hover (Air), Swim 40 ft. (Water)"]]),
      "**Amorphous Form (Air, Fire and Water Only).** It can move through a space as narrow as 1 inch without it counting as Difficult Terrain.",
      STRIKES, "**Slam.** Melee attack, reach 5 ft. Hit: 1d10 + 4 + the spell's level Lightning (Air), Bludgeoning (Earth), Fire (Fire) or Cold (Water) damage."],
    higher: SLOT_LEVEL,
  },

  // Level 5
  "banishing-smite": { castingTime: AFTER_MELEE, text: ["The target takes an extra 5d10 Force damage from the attack. If that leaves it with 50 Hit Points or fewer, it makes a Charisma save or is sent to a harmless demiplane for the duration, where it has the Incapacitated condition. When the spell ends, it returns to the space it left or the nearest unoccupied one."] },
  "circle-of-power": { text: ["A 30-foot Emanation surrounds you for the duration. While in it, you and your allies have Advantage on saves against spells and other magical effects. When one of you succeeds on such a save against an effect that deals half damage on a success, that creature takes no damage instead."] },
  "conjure-volley": { material: "a Melee or Ranged weapon worth 1+ CP", text: ["Spectral copies of the weapon fall in a 40-foot-radius, 20-foot-high Cylinder centered on a point you can see within range. Each creature of your choice in it makes a Dexterity save, taking 8d8 Force damage on a failure or half as much on a success."] },
  "destructive-wave": { text: ["Each creature of your choice in a 30-foot Emanation from you makes a Constitution save. On a failure, it takes 5d6 Thunder damage and 5d6 Radiant or Necrotic damage (your choice) and has the Prone condition. On a success, it takes half as much damage only."] },
  "jallarzis-storm-of-radiance": { material: "a pinch of phosphorus", text: ["A storm of light and thunder fills a 10-foot-radius, 40-foot-high Cylinder centered on a point you can see within range. Creatures inside have the Blinded and Deafened conditions and can't cast spells with a Verbal component.", "When the storm appears, each creature in it makes a Constitution save, taking 2d10 Radiant and 2d10 Thunder damage on a failure or half as much on a success. A creature also makes this save when it enters the storm for the first time on a turn or ends its turn there, at most once per turn."], higher: "The Radiant and the Thunder damage each increase by 1d10 for each slot level above 5." },
  "summon-celestial": {
    material: "a reliquary worth 500+ GP",
    text: ["You call a Celestial Spirit and choose its form: Avenger or Defender.", SPIRIT,
      stats("Celestial Spirit (Large Celestial)", [["AC", "11 + the spell's level, + 2 more for the Defender"], ["HP", "40 + 10 for each spell level above 5"], ["Speed", "30 ft., Fly 40 ft."]]),
      STRIKES, "**Radiant Bow (Avenger Only).** Ranged attack, 600 ft. Hit: 2d6 + 2 + the spell's level Radiant damage.", "**Radiant Mace (Defender Only).** Melee attack, reach 5 ft. Hit: 1d10 + 3 + the spell's level Radiant damage, and the spirit or another creature it can see within 10 feet of the target gains 1d10 Temporary Hit Points.", "**Healing Touch (1/Day).** It touches another creature, which regains 2d8 + the spell's level Hit Points."],
    higher: SLOT_LEVEL,
  },
  "steel-wind-strike": { material: "a Melee weapon worth 1+ SP", text: ["You flourish the weapon and vanish to strike like the wind. Choose up to five creatures you can see within range and make a melee spell attack against each. On a hit, a target takes 6d10 Force damage.", "You can then teleport to an unoccupied space you can see within 5 feet of one of the targets."] },
  "swift-quiver": { material: "a Quiver worth 1+ GP", text: ["When you cast the spell, and as a Bonus Action on your later turns until it ends, you can make two attacks with a weapon that fires Arrows or Bolts, such as a Longbow or Light Crossbow. The spell creates the ammunition for these attacks, which works like nonmagical ammunition and vanishes afterwards."] },
  "synaptic-static": { text: ["Psychic energy bursts in a 20-foot-radius Sphere centered on a point within range. Each creature in it makes an Intelligence save, taking 8d6 Psychic damage on a failure or half as much on a success.", "A creature that fails also has muddled thoughts for 1 minute: it subtracts 1d6 from its attack rolls, ability checks, and Constitution saves to keep Concentration. It makes an Intelligence save at the end of each of its turns, ending the effect on a success."] },
  "yolandes-regal-presence": { material: "a miniature tiara", text: ["A 10-foot Emanation of majesty surrounds you for the duration. Whenever it enters the space of a creature you can see, and whenever such a creature enters it or ends its turn there, you can make that creature attempt a Wisdom save, at most once per turn.", "On a failure, it takes 4d6 Psychic damage and has the Prone condition, and you can push it up to 10 feet away from you. On a success, it takes half as much damage only."], higher: "The damage increases by 1d6 for each slot level above 5." },

  // Levels 6–8
  "arcane-gate": { text: ["You create two linked portals on the ground: one at a point you can see within 10 feet of you, the other at a point you can see within range. Each is a 10-foot-diameter ring hovering just off the ground, usable and visible as a portal from one side you choose.", "Anything that enters the front of one portal comes out of the other as if they touched. As a Bonus Action, you can rotate the rings so the active side faces another way."] },
  "summon-fiend": {
    material: "a bloody vial worth 600+ GP",
    text: ["You call a Fiendish Spirit and choose its form: Demon, Devil or Yugoloth.", SPIRIT,
      stats("Fiendish Spirit (Large Fiend)", [["AC", "12 + the spell's level"], ["HP", "50 (Demon), 40 (Devil) or 60 (Yugoloth), + 15 for each spell level above 6"], ["Speed", "40 ft.; Climb 40 ft. (Demon), Fly 60 ft. (Devil)"]]),
      "**Death Throes (Demon Only).** When it drops to 0 Hit Points or the spell ends, it explodes. Each creature in a 10-foot Emanation from it makes a Dexterity save (your spell save DC), taking 2d10 + the spell's level Fire damage on a failure or half as much on a success.", "**Devil's Sight (Devil Only).** Magical Darkness doesn't impede its Darkvision.", "**Magic Resistance.** It has Advantage on saves against spells and other magical effects.",
      STRIKES, "**Bite (Demon Only).** Melee attack, reach 5 ft. Hit: 1d12 + 3 + the spell's level Necrotic damage.", "**Claws (Yugoloth Only).** Melee attack, reach 5 ft. Hit: 1d8 + 3 + the spell's level Slashing damage. Right after the attack, hit or miss, it can teleport up to 30 feet.", "**Fiery Strike (Devil Only).** Melee or ranged attack, reach 5 ft. or range 150 ft. Hit: 2d6 + 3 + the spell's level Fire damage."],
    higher: SLOT_LEVEL,
  },
  "tashas-bubbling-cauldron": { material: "a gilded ladle worth 500+ GP", text: ["A claw-footed cauldron of bubbling liquid appears on the ground in an unoccupied space within 5 feet of you. It can't be moved, and it vanishes when the spell ends with whatever is still in it.", "The liquid takes on the properties of a Common or Uncommon potion you choose when you cast the spell (such as a Potion of Healing). As a Bonus Action, you or an ally can reach in and take out one potion of that kind. The cauldron makes a number of potions equal to your spellcasting ability modifier (minimum 1).", "Potions taken from it that haven't been used vanish when you cast this spell again."] },
  "power-word-fortify": { text: ["You bolster up to six creatures you can see within range. Divide 120 Temporary Hit Points among them as you choose."] },
  telepathy: { material: "a pair of linked silver rings", text: ["You form a telepathic link with a willing creature you're familiar with, anywhere on the same plane of existence as you. The spell ends if you are no longer on the same plane.", "For the duration, you and the target can instantly share words, images, sounds and other sensory messages, and it recognizes you as the sender. A target with an Intelligence of at least 1 understands the meaning of what you send."] },
};
