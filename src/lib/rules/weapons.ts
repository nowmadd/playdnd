// 2024 rules: weapons and their mastery properties.
// Used for Weapon Mastery now and for attacks and equipment later.

export type MasteryProperty = "Cleave" | "Graze" | "Nick" | "Push" | "Sap" | "Slow" | "Topple" | "Vex";

export const MASTERY_PROPERTIES: Record<MasteryProperty, string> = {
  Cleave: "On a melee hit, make one extra attack against a second creature within 5 ft of the first (no ability modifier to damage). Once per turn.",
  Graze: "On a miss, deal damage equal to the ability modifier you used for the attack.",
  Nick: "Make the extra Light-weapon attack as part of the Attack action instead of a Bonus Action. Once per turn.",
  Push: "On a hit, push a Large or smaller creature up to 10 ft away from you.",
  Sap: "On a hit, the creature has Disadvantage on its next attack roll before your next turn.",
  Slow: "On a hit that deals damage, reduce the creature's Speed by 10 ft until your next turn.",
  Topple: "On a hit, the creature makes a Con save (DC 8 + ability modifier + Proficiency Bonus) or falls Prone.",
  Vex: "On a hit that deals damage, you have Advantage on your next attack roll against that creature before your next turn ends.",
};

export interface Weapon {
  id: string;
  name: string;
  category: "Simple" | "Martial";
  kind: "Melee" | "Ranged";
  damage: string; // e.g. "1d8 Slashing"
  properties: string[];
  mastery: MasteryProperty;
  /** Price in GP (1 SP = 0.1 GP, 1 CP = 0.01 GP), from the SRD 5.2 Weapons table. */
  cost: number;
  /** Pounds, from the same table. */
  weight: number;
  /** Ammunition it fires (a gear id in gear.ts). */
  ammo?: string;
}

type Row = [string, Weapon["category"], Weapon["kind"], string, string, MasteryProperty];

const ROWS: Row[] = [
  ["Club", "Simple", "Melee", "1d4 Bludgeoning", "Light", "Slow"],
  ["Dagger", "Simple", "Melee", "1d4 Piercing", "Finesse, Light, Thrown (20/60)", "Nick"],
  ["Greatclub", "Simple", "Melee", "1d8 Bludgeoning", "Two-Handed", "Push"],
  ["Handaxe", "Simple", "Melee", "1d6 Slashing", "Light, Thrown (20/60)", "Vex"],
  ["Javelin", "Simple", "Melee", "1d6 Piercing", "Thrown (30/120)", "Slow"],
  ["Light Hammer", "Simple", "Melee", "1d4 Bludgeoning", "Light, Thrown (20/60)", "Nick"],
  ["Mace", "Simple", "Melee", "1d6 Bludgeoning", "", "Sap"],
  ["Quarterstaff", "Simple", "Melee", "1d6 Bludgeoning", "Versatile (1d8)", "Topple"],
  ["Sickle", "Simple", "Melee", "1d4 Slashing", "Light", "Nick"],
  ["Spear", "Simple", "Melee", "1d6 Piercing", "Thrown (20/60), Versatile (1d8)", "Sap"],
  ["Dart", "Simple", "Ranged", "1d4 Piercing", "Finesse, Thrown (20/60)", "Vex"],
  ["Light Crossbow", "Simple", "Ranged", "1d8 Piercing", "Ammunition (80/320), Loading, Two-Handed", "Slow"],
  ["Shortbow", "Simple", "Ranged", "1d6 Piercing", "Ammunition (80/320), Two-Handed", "Vex"],
  ["Sling", "Simple", "Ranged", "1d4 Bludgeoning", "Ammunition (30/120)", "Slow"],
  ["Battleaxe", "Martial", "Melee", "1d8 Slashing", "Versatile (1d10)", "Topple"],
  ["Flail", "Martial", "Melee", "1d8 Bludgeoning", "", "Sap"],
  ["Glaive", "Martial", "Melee", "1d10 Slashing", "Heavy, Reach, Two-Handed", "Graze"],
  ["Greataxe", "Martial", "Melee", "1d12 Slashing", "Heavy, Two-Handed", "Cleave"],
  ["Greatsword", "Martial", "Melee", "2d6 Slashing", "Heavy, Two-Handed", "Graze"],
  ["Halberd", "Martial", "Melee", "1d10 Slashing", "Heavy, Reach, Two-Handed", "Cleave"],
  ["Lance", "Martial", "Melee", "1d10 Piercing", "Heavy, Reach, Two-Handed (unless mounted)", "Topple"],
  ["Longsword", "Martial", "Melee", "1d8 Slashing", "Versatile (1d10)", "Sap"],
  ["Maul", "Martial", "Melee", "2d6 Bludgeoning", "Heavy, Two-Handed", "Topple"],
  ["Morningstar", "Martial", "Melee", "1d8 Piercing", "", "Sap"],
  ["Pike", "Martial", "Melee", "1d10 Piercing", "Heavy, Reach, Two-Handed", "Push"],
  ["Rapier", "Martial", "Melee", "1d8 Piercing", "Finesse", "Vex"],
  ["Scimitar", "Martial", "Melee", "1d6 Slashing", "Finesse, Light", "Nick"],
  ["Shortsword", "Martial", "Melee", "1d6 Piercing", "Finesse, Light", "Vex"],
  ["Trident", "Martial", "Melee", "1d8 Piercing", "Thrown (20/60), Versatile (1d10)", "Topple"],
  ["Warhammer", "Martial", "Melee", "1d8 Bludgeoning", "Versatile (1d10)", "Push"],
  ["War Pick", "Martial", "Melee", "1d8 Piercing", "Versatile (1d10)", "Sap"],
  ["Whip", "Martial", "Melee", "1d4 Slashing", "Finesse, Reach", "Slow"],
  ["Blowgun", "Martial", "Ranged", "1 Piercing", "Ammunition (25/100), Loading", "Vex"],
  ["Hand Crossbow", "Martial", "Ranged", "1d6 Piercing", "Ammunition (30/120), Light, Loading", "Vex"],
  ["Heavy Crossbow", "Martial", "Ranged", "1d10 Piercing", "Ammunition (100/400), Heavy, Loading, Two-Handed", "Push"],
  ["Longbow", "Martial", "Ranged", "1d8 Piercing", "Ammunition (150/600), Heavy, Two-Handed", "Slow"],
  ["Musket", "Martial", "Ranged", "1d12 Piercing", "Ammunition (40/120), Loading, Two-Handed", "Slow"],
  ["Pistol", "Martial", "Ranged", "1d10 Piercing", "Ammunition (30/90), Loading", "Vex"],
];

const COST: Record<string, number> = { "Club": 0.1, "Dagger": 2, "Greatclub": 0.2, "Handaxe": 5, "Javelin": 0.5, "Light Hammer": 2, "Mace": 5, "Quarterstaff": 0.2, "Sickle": 1, "Spear": 1, "Dart": 0.05, "Light Crossbow": 25, "Shortbow": 25, "Sling": 0.1, "Battleaxe": 10, "Flail": 10, "Glaive": 20, "Greataxe": 30, "Greatsword": 50, "Halberd": 20, "Lance": 10, "Longsword": 15, "Maul": 10, "Morningstar": 15, "Pike": 5, "Rapier": 25, "Scimitar": 25, "Shortsword": 10, "Trident": 5, "Warhammer": 15, "War Pick": 5, "Whip": 2, "Blowgun": 10, "Hand Crossbow": 75, "Heavy Crossbow": 50, "Longbow": 50, "Musket": 500, "Pistol": 250 };

const WEIGHT: Record<string, number> = { "Club": 2, "Dagger": 1, "Greatclub": 10, "Handaxe": 2, "Javelin": 2, "Light Hammer": 2, "Mace": 4, "Quarterstaff": 4, "Sickle": 2, "Spear": 3, "Dart": 0.25, "Light Crossbow": 5, "Shortbow": 2, "Sling": 0, "Battleaxe": 4, "Flail": 2, "Glaive": 6, "Greataxe": 7, "Greatsword": 6, "Halberd": 6, "Lance": 6, "Longsword": 3, "Maul": 10, "Morningstar": 4, "Pike": 18, "Rapier": 2, "Scimitar": 3, "Shortsword": 2, "Trident": 4, "Warhammer": 5, "War Pick": 2, "Whip": 3, "Blowgun": 1, "Hand Crossbow": 3, "Heavy Crossbow": 18, "Longbow": 2, "Musket": 10, "Pistol": 3 };

const AMMO: Record<string, string> = { "Light Crossbow": "bolts", "Hand Crossbow": "bolts", "Heavy Crossbow": "bolts", "Shortbow": "arrows", "Longbow": "arrows", "Sling": "sling-bullets", "Blowgun": "needles", "Musket": "firearm-bullets", "Pistol": "firearm-bullets" };

/** What each weapon property does, in short (SRD 5.2 "Equipment"). */
export const WEAPON_PROPERTIES: Record<string, string> = {
  Ammunition: "Needs ammunition: each attack uses one piece, and drawing it is part of the attack. After a fight, 1 minute recovers half of what you shot. Beyond the first range number you have Disadvantage; you can't shoot past the second.",
  Finesse: "Use Strength or Dexterity, the same one for attack and damage.",
  Heavy: "Disadvantage on attacks if your Strength (Melee) or Dexterity (Ranged) score is below 13.",
  Light: "After attacking with it in the Attack action, make one extra attack as a Bonus Action with a different Light weapon, without your ability modifier to damage (unless it's negative).",
  Loading: "Only one shot per action, Bonus Action or Reaction, however many attacks you have.",
  Reach: "Adds 5 ft to your reach, for Opportunity Attacks too.",
  Thrown: "Can be thrown for a ranged attack, and drawn as part of it. A Melee weapon uses the same ability as in melee. Beyond the first range number you have Disadvantage; you can't throw past the second.",
  "Two-Handed": "Needs two hands to attack.",
  Versatile: "One or two hands: the damage in parentheses is for two hands in melee.",
};

export const WEAPONS: Weapon[] = ROWS.map(([name, category, kind, damage, props, mastery]) => ({
  id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  name,
  category,
  kind,
  damage,
  properties: props ? props.split(", ") : [],
  mastery,
  cost: COST[name],
  weight: WEIGHT[name],
  ...(AMMO[name] ? { ammo: AMMO[name] } : {}),
}));

export const getWeapon = (id: string) => WEAPONS.find((w) => w.id === id);

const hasProp = (w: Weapon, prop: string) => w.properties.some((p) => p.startsWith(prop));

/**
 * Whether a class's weapon proficiencies (as written on the class, e.g. "Simple",
 * "Martial", "Martial weapons with the Finesse or Light property") cover a weapon.
 */
export function isProficientWith(proficiencies: string[], w: Weapon): boolean {
  return proficiencies.some((p) => {
    if (p === w.category) return true;
    if (w.category !== "Martial" || !p.startsWith("Martial weapons with")) return false;
    const finesse = p.includes("Finesse") && hasProp(w, "Finesse");
    const light = p.includes("Light") && hasProp(w, "Light");
    return finesse || light;
  });
}
