// Leveled spells that deal damage: how they hit, what they deal at their own level, and what each
// slot level above adds. Mechanics only, in our own words (2024 rules). Cantrips are in spellAttacks.ts.
import type { Ability } from "./types";

export type SpellHit =
  | "melee"
  | "ranged"
  /** No attack roll and no save (Magic Missile, a smite's extra damage, Witch Bolt's later bolts). */
  | "auto"
  | { save: Ability; half: boolean };

export interface SpellDamage {
  hit: SpellHit;
  /** At the spell's own level: "2d12 Lightning", or several parts "2d10 Bludgeoning + 4d6 Cold". */
  damage: string;
  /** Added for each slot level above the spell's: "1d6" (to the first part) or "1d6 Fire + 1d6 Radiant". */
  upcast?: string;
  /** Darts that each deal `damage`: one more for each slot level above (Magic Missile). */
  darts?: number;
  /** The spellcasting ability modifier is added to the damage. */
  addMod?: boolean;
  /** One entry for each damage type the caster picks from ("TYPE" in `damage`). */
  types?: string[];
  /** Shown after the spell's name: "explosion", "later turns". */
  label?: string;
  /**
   * Used on a later turn while the spell lasts, not as part of casting it: what it takes ("free" for
   * extra damage on a hit), and only while concentrating on the spell when it needs Concentration.
   */
  later?: "action" | "bonus" | "free";
  note?: string;
}

const half = (save: Ability): SpellHit => ({ save, half: true });
const full = (save: Ability): SpellHit => ({ save, half: false });
const ORB = ["Acid", "Cold", "Fire", "Lightning", "Poison", "Thunder"];
const SPIRIT = ["Radiant", "Necrotic"];

export const LEVELED_DAMAGE: Record<string, SpellDamage[]> = {
  // Level 1
  "arms-of-hadar": [{ hit: half("str"), damage: "2d6 Necrotic", upcast: "1d6", note: "Creatures within 10 ft; a failed save also takes its Reaction." }],
  "burning-hands": [{ hit: half("dex"), damage: "3d6 Fire", upcast: "1d6", note: "15-ft Cone." }],
  "chromatic-orb": [{ hit: "ranged", damage: "3d8 TYPE", upcast: "1d8", types: ORB, note: "Matching dice let it leap to another creature within 30 ft." }],
  "dissonant-whispers": [{ hit: half("wis"), damage: "3d6 Psychic", upcast: "1d6", note: "A failed save also makes it use its Reaction to move away." }],
  "divine-smite": [{ hit: "auto", damage: "2d8 Radiant", upcast: "1d8", note: "On the creature you just hit; +1d8 against a Fiend or Undead." }],
  "guiding-bolt": [{ hit: "ranged", damage: "4d6 Radiant", upcast: "1d6", note: "On a hit, the next attack roll against it before your next turn ends has Advantage." }],
  "hail-of-thorns": [{ hit: half("dex"), damage: "1d10 Piercing", upcast: "1d10", note: "The target you hit and each creature within 5 ft of it." }],
  "hellish-rebuke": [{ hit: half("dex"), damage: "2d10 Fire", upcast: "1d10", note: "The creature that damaged you." }],
  hex: [{ hit: "auto", damage: "1d6 Necrotic", label: "extra damage", later: "free", note: "When you hit the cursed target with an attack roll." }],
  "hunters-mark": [{ hit: "auto", damage: "1d6 Force", label: "extra damage", later: "free", note: "When you hit the marked target with an attack roll." }],
  "ice-knife": [
    { hit: "ranged", damage: "1d10 Piercing", note: "Hit or miss, the shard then explodes." },
    { hit: full("dex"), damage: "2d6 Cold", upcast: "1d6", label: "explosion", note: "The target and each creature within 5 ft of it." },
  ],
  "inflict-wounds": [{ hit: half("con"), damage: "2d10 Necrotic", upcast: "1d10" }],
  "magic-missile": [{ hit: "auto", damage: "1d4+1 Force", darts: 3, note: "All darts at one creature; for several, roll here once per creature and correct HP." }],
  "ray-of-sickness": [{ hit: "ranged", damage: "2d8 Poison", upcast: "1d8", note: "On a hit it's also Poisoned until the end of your next turn." }],
  "searing-smite": [{ hit: "auto", damage: "1d6 Fire", upcast: "1d6", note: "On the creature you just hit; it burns until it succeeds on a Con save." }],
  "thunderous-smite": [{ hit: "auto", damage: "2d6 Thunder", upcast: "1d6", note: "On the creature you just hit; a failed Str save pushes it 10 ft and knocks it Prone." }],
  thunderwave: [{ hit: half("con"), damage: "2d8 Thunder", upcast: "1d8", note: "15-ft Cube; a failed save also pushes 10 ft." }],
  "witch-bolt": [
    { hit: "ranged", damage: "2d12 Lightning", upcast: "1d12" },
    { hit: "auto", damage: "1d12 Lightning", label: "later turns", later: "bonus", note: "Each later turn, even if the first attack missed." },
  ],
  "wrathful-smite": [{ hit: "auto", damage: "1d6 Necrotic", upcast: "1d6", note: "On the creature you just hit; a failed Wis save Frightens it." }],
  // Level 2
  "acid-arrow": [{ hit: "ranged", damage: "4d4 Acid", upcast: "1d4", note: "2d4 more Acid at the end of its next turn; on a miss, half the first damage only." }],
  "cloud-of-daggers": [{ hit: "auto", damage: "4d4 Slashing", upcast: "2d4", note: "A creature entering the cube or starting its turn there; once per turn." }],
  "flame-blade": [
    { hit: "melee", damage: "3d6 Fire", upcast: "1d6", addMod: true },
    { hit: "melee", damage: "3d6 Fire", upcast: "1d6", addMod: true, label: "later turns", later: "action" },
  ],
  "flaming-sphere": [
    { hit: half("dex"), damage: "2d6 Fire", upcast: "1d6", note: "A creature ending its turn within 5 ft of the sphere." },
    { hit: half("dex"), damage: "2d6 Fire", upcast: "1d6", label: "ram", later: "bonus", note: "Move the sphere 30 ft into a creature." },
  ],
  "heat-metal": [
    { hit: "auto", damage: "2d8 Fire", upcast: "1d8", note: "Whoever touches the object." },
    { hit: "auto", damage: "2d8 Fire", upcast: "1d8", label: "later turns", later: "bonus" },
  ],
  "mind-spike": [{ hit: half("wis"), damage: "3d8 Psychic", upcast: "1d8" }],
  "scorching-ray": [{ hit: "ranged", damage: "2d6 Fire", note: "Three rays, one more for each slot level above 2: roll each one." }],
  "shining-smite": [{ hit: "auto", damage: "2d6 Radiant", upcast: "1d6", note: "On the creature you just hit; it glows and attacks against it have Advantage." }],
  shatter: [{ hit: half("con"), damage: "3d8 Thunder", upcast: "1d8", note: "10-ft-radius Sphere." }],
  "spiritual-weapon": [
    { hit: "melee", damage: "1d8 Force", upcast: "1d8", addMod: true, note: "Against a creature within 5 ft of the weapon." },
    { hit: "melee", damage: "1d8 Force", upcast: "1d8", addMod: true, label: "later turns", later: "bonus" },
  ],
  moonbeam: [
    { hit: half("con"), damage: "2d10 Radiant", upcast: "1d10", note: "A creature entering the beam or ending its turn there; once per turn." },
  ],
  // Level 3
  "blinding-smite": [{ hit: "auto", damage: "3d8 Radiant", upcast: "1d8", note: "On the creature you just hit; it's Blinded until it succeeds on a Con save." }],
  "call-lightning": [
    { hit: half("dex"), damage: "3d10 Lightning", upcast: "1d10", note: "5-ft radius under the cloud." },
    { hit: half("dex"), damage: "3d10 Lightning", upcast: "1d10", label: "later turns", later: "action" },
  ],
  "conjure-barrage": [{ hit: half("dex"), damage: "5d8 Force", upcast: "1d8", note: "60-ft Cone." }],
  fireball: [{ hit: half("dex"), damage: "8d6 Fire", upcast: "1d6", note: "20-ft-radius Sphere." }],
  "lightning-bolt": [{ hit: half("dex"), damage: "8d6 Lightning", upcast: "1d6", note: "100-ft Line." }],
  "spirit-guardians": [{ hit: half("wis"), damage: "3d8 TYPE", upcast: "1d8", types: SPIRIT, note: "An enemy entering the emanation or ending its turn there; once per turn." }],
  "vampiric-touch": [
    { hit: "melee", damage: "3d6 Necrotic", upcast: "1d6", note: "You regain HP equal to half the damage dealt." },
    { hit: "melee", damage: "3d6 Necrotic", upcast: "1d6", label: "later turns", later: "action" },
  ],
  // Level 4
  "black-tentacles": [{ hit: full("str"), damage: "3d6 Bludgeoning", note: "A failed save also Restrains it." }],
  blight: [{ hit: half("con"), damage: "8d8 Necrotic", upcast: "1d8", note: "Plant creatures have Disadvantage and take the most damage." }],
  "ice-storm": [{ hit: half("dex"), damage: "2d10 Bludgeoning + 4d6 Cold", upcast: "1d10 Bludgeoning", note: "20-ft-radius Cylinder." }],
  "phantasmal-killer": [{ hit: half("wis"), damage: "4d10 Psychic", upcast: "1d10" }],
  "staggering-smite": [{ hit: "auto", damage: "4d6 Psychic", upcast: "1d6", note: "On the creature you just hit; a failed Wis save Stuns it until the end of your next turn." }],
  "vitriolic-sphere": [{ hit: half("dex"), damage: "10d4 Acid", upcast: "2d4", note: "20-ft-radius Sphere; a failed save also takes 5d4 Acid at the end of its next turn." }],
  "wall-of-fire": [{ hit: half("dex"), damage: "5d8 Fire", upcast: "1d8" }],
  // Level 5
  "banishing-smite": [{ hit: "auto", damage: "5d10 Force", note: "On the creature you just hit; at 50 HP or fewer it's banished." }],
  cloudkill: [{ hit: half("con"), damage: "5d8 Poison", upcast: "1d8" }],
  "cone-of-cold": [{ hit: half("con"), damage: "8d8 Cold", upcast: "1d8", note: "60-ft Cone." }],
  "conjure-volley": [{ hit: half("dex"), damage: "8d8 Force", note: "40-ft-radius Cylinder." }],
  "flame-strike": [{ hit: half("dex"), damage: "5d6 Fire + 5d6 Radiant", upcast: "1d6 Fire + 1d6 Radiant", note: "10-ft-radius Cylinder." }],
  "insect-plague": [{ hit: half("con"), damage: "4d10 Piercing", upcast: "1d10" }],
  "steel-wind-strike": [{ hit: "melee", damage: "6d10 Force", note: "Up to five creatures: roll once for each." }],
  "synaptic-static": [{ hit: half("int"), damage: "8d6 Psychic", note: "20-ft-radius Sphere; a failed save also subtracts 1d6 from its rolls." }],
  // Level 6
  "blade-barrier": [{ hit: half("dex"), damage: "6d10 Force" }],
  "chain-lightning": [{ hit: half("dex"), damage: "10d8 Lightning", note: "The target and up to three more; one more for each slot level above 6." }],
  "circle-of-death": [{ hit: half("con"), damage: "8d8 Necrotic", upcast: "2d8", note: "60-ft-radius Sphere." }],
  disintegrate: [{ hit: full("dex"), damage: "10d6+40 Force", upcast: "3d6", note: "At 0 HP the target turns to dust." }],
  "freezing-sphere": [{ hit: half("con"), damage: "10d6 Cold", upcast: "1d6", note: "60-ft-radius Sphere." }],
  harm: [{ hit: half("con"), damage: "14d6 Necrotic", note: "Its HP maximum drops by the Necrotic damage taken." }],
  sunbeam: [{ hit: half("con"), damage: "6d8 Radiant", note: "A failed save also Blinds it until your next turn." }],
  // Level 7
  "arcane-sword": [
    { hit: "melee", damage: "4d12 Force", addMod: true },
    { hit: "melee", damage: "4d12 Force", addMod: true, label: "later turns", later: "bonus" },
  ],
  "finger-of-death": [{ hit: half("con"), damage: "7d8+30 Necrotic" }],
  "fire-storm": [{ hit: half("dex"), damage: "7d10 Fire" }],
  // Level 8
  befuddlement: [{ hit: half("int"), damage: "10d12 Psychic", note: "A failed save also stops it casting spells or taking the Magic action." }],
  "incendiary-cloud": [{ hit: half("dex"), damage: "10d8 Fire" }],
  sunburst: [{ hit: half("con"), damage: "12d6 Radiant", note: "60-ft-radius Sphere; a failed save also Blinds it." }],
  // Level 9
  "meteor-swarm": [{ hit: half("dex"), damage: "20d6 Fire + 20d6 Bludgeoning", note: "Each 40-ft-radius Sphere; a creature in several is hit once." }],
  weird: [{ hit: half("wis"), damage: "10d10 Psychic" }],
};

/** The damage at a slot level: extra dice for each level above the spell's, more darts, and the modifier. */
export function damageAt(d: SpellDamage, spellLevel: number, slotLevel: number, mod = 0, type?: string): string {
  const extra = Math.max(0, slotLevel - spellLevel);
  let parts = d.damage.replace("TYPE", type ?? "").split(" + ").map((p) => {
    const [dice, ...t] = p.split(" ");
    return { dice, type: t.join(" ") };
  });
  if (d.darts) {
    const n = d.darts + extra;
    parts = parts.map((p) => ({ ...p, dice: p.dice.replace(/^1d(\d+)\+(\d+)$/, (_, s, b) => `${n}d${s}+${n * Number(b)}`) }));
  } else if (d.upcast && extra) {
    for (const add of d.upcast.split(" + ")) {
      const [dice, ...t] = add.split(" ");
      const target = t.length ? parts.find((p) => p.type === t.join(" ")) : parts[0];
      if (target) target.dice = addDice(target.dice, dice, extra);
    }
  }
  if (d.addMod && mod) parts[0].dice = addFlat(parts[0].dice, mod);
  return parts.map((p) => `${p.dice} ${p.type}`).join(" + ");
}

/** "2d12" plus "1d12" three times: "5d12". The flat part ("+40") stays. */
function addDice(dice: string, add: string, times: number): string {
  const [n, s] = add.split("d").map(Number);
  const m = /^(\d+)d(\d+)(.*)$/.exec(dice);
  return m && Number(m[2]) === s ? `${Number(m[1]) + n * times}d${s}${m[3]}` : dice;
}

function addFlat(dice: string, mod: number): string {
  const m = /^(\d+d\d+)([+-]\d+)?$/.exec(dice);
  if (!m) return dice;
  const total = Number(m[2] ?? 0) + mod;
  return `${m[1]}${total ? (total > 0 ? `+${total}` : `${total}`) : ""}`;
}
