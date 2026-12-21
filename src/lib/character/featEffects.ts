// What General feats and Epic Boons do to the sheet: speed, senses, saves, training, defenses, tracked
// uses, spells, attack notes and extra attacks. Origin feats and Fighting Styles are applied in rules.ts.
// Feat text: src/lib/rules/levelFeats.ts. The result has the same shape as a class's effects, so it's
// merged with them (see deriveStats).

import { getSpell, type Ability, type AbilityScores } from "../rules";
import { featChoice, featPick, ritualCasterSpells, type EffectiveInput, type LevelFeatPick } from "./advancement";
import { emptyEffects, type ClassEffects } from "./classEffects";

export interface FeatContext {
  level: number;
  modifiers: AbilityScores;
  pb: number;
  /** Every feat the character has (featIds). */
  feats: string[];
  /** Ability scores (Boon of Irresistible Offense adds a score to damage). */
  scores?: AbilityScores;
}

export interface FeatEffects extends ClassEffects {
  /** Added to the Hit Point maximum (Boon of Fortitude). */
  hpBonus: number;
}

const LONG = "Long Rest";
const SHORT = "Short or Long Rest";
const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
const name = (id: string) => getSpell(id)?.name ?? id;

/** The score a feat increased: its spellcasting ability, or the one other numbers use. */
const raised = (pick: LevelFeatPick | undefined, fallback: Ability): Ability => (Object.keys(pick?.asi ?? {})[0] as Ability | undefined) ?? fallback;

export function featEffects(input: EffectiveInput, ctx: FeatContext): FeatEffects {
  const fx: FeatEffects = { ...emptyEffects(), attacksPerAction: 0, hpBonus: 0 };
  const { level, modifiers, pb, feats } = ctx;
  const has = (id: string) => feats.includes(id);
  const add = (source: string, resource: string, value: string, recharge?: string, track: Partial<ClassEffects["resources"][number]> = {}) =>
    fx.resources.push({ name: resource, value, source, recharge, ...track });
  const note = (text: string, filter: Omit<ClassEffects["attackNotes"][number], "text"> = {}) => fx.attackNotes.push({ text, ...filter });

  // Speed and movement
  const speed: string[] = [];
  if (has("speedy")) {
    fx.speedBonus += 10;
    speed.push("Speedy");
    fx.defenses.push("Opportunity Attacks against you have Disadvantage (Speedy)");
  }
  if (has("boon-of-speed")) {
    fx.speedBonus += 30;
    speed.push("Boon of Speed");
    add("Boon of Speed", "Escape Artist", "Bonus Action: Disengage, and end the Grappled condition on you");
  }
  if (speed.length) fx.speedLabel = speed.join(", ");
  if (has("athlete")) fx.movement.push("Climb Speed equal to your Speed (Athlete)", "Stand up from Prone for 5 ft of movement; running jumps need only 5 ft first (Athlete)");
  if (has("charger")) add("Charger", "Charge", "Dash: +10 ft Speed for that action. After 10 ft straight toward a target, once per turn: a melee hit (Attack action) deals +1d8 or pushes it 10 ft");

  // Senses
  if (has("skulker")) {
    fx.senses.push("Blindsight 10 ft");
    fx.defenses.push("Advantage on Dexterity (Stealth) to Hide in combat; a miss while hidden doesn't reveal you (Skulker)");
  }

  // Training
  if (has("lightly-armored")) fx.armorTraining.push("Light", "Shields");
  if (has("moderately-armored")) fx.armorTraining.push("Medium");
  if (has("heavily-armored")) fx.armorTraining.push("Heavy");
  if (has("martial-weapon-training")) fx.weaponProficiencies.push("Martial");
  const resilient = featPick(input, "resilient");
  if (resilient?.asi) fx.saveProficiencies.push(...(Object.keys(resilient.asi) as Ability[]));

  // Defenses and other always-on rules
  if (has("durable")) fx.defenses.push("Advantage on Death Saving Throws (Durable)");
  if (has("war-caster")) fx.defenses.push("Advantage on Constitution saves to maintain Concentration (War Caster)");
  if (has("heavy-armor-master")) fx.defenses.push(`In Heavy armor: Bludgeoning, Piercing and Slashing damage from attacks is reduced by ${pb} (Heavy Armor Master)`);
  for (const t of input.advanced?.all?.flatMap((l) => (l.feat?.id === "elemental-adept" ? l.feat.damageTypes ?? [] : [])) ?? []) {
    fx.defenses.push(`Your spells' ${t} damage ignores Resistance, and 1s on its damage dice count as 2s (Elemental Adept)`);
  }
  const energy = featPick(input, "boon-of-energy-resistance");
  if (energy) {
    const types = featChoice(input, "boon-of-energy-resistance", energy.damageTypes ?? []);
    if (types.length) fx.defenses.push(`Resistance: ${types.join(", ")}`);
    add("Boon of Energy Resistance", "Energy Redirection", `Reaction when you take ${types.join(" or ") || "that"} damage: a creature within 60 ft makes a DC ${8 + modifiers.con + pb} Dexterity save or takes 2d12${fmt(modifiers.con)} of that type`);
  }
  if (has("poisoner")) fx.defenses.push("Your Poison damage ignores Resistance (Poisoner)");
  if (has("mage-slayer")) {
    note("Mage Slayer: a creature you damage has Disadvantage on its save to keep Concentration.");
    add("Mage Slayer", "Guarded Mind", "turn a failed Intelligence, Wisdom or Charisma save into a success", SHORT, { uses: 1, reset: "short" });
  }
  if (has("actor")) add("Actor", "Impersonation and Mimicry", `Advantage on Deception and Performance while disguised; seeing through your mimicry is a DC ${8 + modifiers.cha + pb} Wisdom (Insight) check`);
  if (has("keen-mind")) add("Keen Mind", "Quick Study", "take the Study action as a Bonus Action");
  if (has("observant")) add("Observant", "Quick Search", "take the Search action as a Bonus Action");

  // Epic Boons that are used in play
  if (has("boon-of-combat-prowess")) add("Boon of Combat Prowess", "Peerless Aim", "when you miss with an attack roll, hit instead; once per turn");
  if (has("boon-of-dimensional-travel")) add("Boon of Dimensional Travel", "Blink Steps", "right after the Attack or Magic action, teleport up to 30 ft to a space you can see");
  if (has("boon-of-spell-recall")) add("Boon of Spell Recall", "Free Casting", "casting with a level 1–4 slot: roll 1d4; if it equals the slot's level, the slot isn't spent");
  if (has("boon-of-the-night-spirit")) add("Boon of the Night Spirit", "Merge with Shadows", "in Dim Light or Darkness: Bonus Action to become Invisible until you take an action, Bonus Action or Reaction");
  if (has("boon-of-irresistible-offense")) {
    const a = raised(featPick(input, "boon-of-irresistible-offense"), "str");
    note(`Boon of Irresistible Offense: on a 20 to hit, +${ctx.scores?.[a] ?? 0} damage (your ${a === "str" ? "Strength" : "Dexterity"} score).`);
  }

  // Hit Points and healing
  if (has("boon-of-fortitude")) {
    fx.hpBonus += 40;
    add("Boon of Fortitude", "Fortified Health", `once per turn when you regain HP, regain ${Math.max(0, modifiers.con)} more`);
  }
  if (has("boon-of-recovery")) {
    add("Boon of Recovery", "Last Stand", "drop to 1 HP instead of 0 and regain half your HP maximum", LONG, { uses: 1, reset: "long", atZeroHp: { halfMax: true } });
    add("Boon of Recovery", "Recover Vitality", "10d10: Bonus Action, spend any number, roll them and regain that many HP", LONG, { uses: 10, reset: "long", pool: true });
  }
  if (has("durable")) add("Durable", "Speedy Recovery", "Bonus Action: spend one Hit Point Die, roll it and regain that many HP");
  if (has("chef")) {
    add("Chef", "Treats", `${pb} treats, each a Bonus Action for ${pb} Temporary HP (made in 1 hour or at the end of a Long Rest; they last 8 hours)`, LONG, { uses: pb, reset: "long" });
    add("Chef", "Replenishing Meal", `Short Rest: up to ${4 + pb} creatures who spend Hit Dice regain an extra 1d8 HP`);
  }
  if (has("inspiring-leader")) {
    const temp = Math.max(0, level + modifiers[raised(featPick(input, "inspiring-leader"), "cha")]);
    fx.rest.tempHp = temp;
    add("Inspiring Leader", "Bolstering Performance", `after a Short or Long Rest: ${temp} Temporary HP to up to six creatures within 30 ft, you included`);
  }

  // Spells
  const touched = (id: string, fixed: string, title: string) => {
    const pick = featPick(input, id);
    if (!pick) return;
    const spells = [fixed, ...(pick.spells ?? [])];
    fx.spellGroups.push({ title, ability: raised(pick, "int"), spells, note: "always prepared; each once per Long Rest without a slot, and with your spell slots" });
    for (const s of spells) add(title, `${name(s)} (free)`, "cast without a spell slot", LONG, { uses: 1, reset: "long" });
  };
  touched("fey-touched", "misty-step", "Fey-Touched");
  touched("shadow-touched", "invisibility", "Shadow-Touched");
  if (has("telepathic")) {
    fx.spellGroups.push({ title: "Telepathic", ability: raised(featPick(input, "telepathic"), "int"), spells: ["detect-thoughts"], note: "always prepared; once per Long Rest without a slot or components, and with your spell slots" });
    add("Telepathic", "Detect Thoughts (free)", "cast without a spell slot or components", LONG, { uses: 1, reset: "long" });
    add("Telepathic", "Telepathic Utterance", "speak telepathically to a creature you can see within 60 ft, in a language you know");
  }
  if (has("telekinetic")) {
    const ability = raised(featPick(input, "telekinetic"), "int");
    fx.spellGroups.push({ title: "Telekinetic", ability, spells: ["mage-hand"], note: "no Verbal or Somatic components; the hand can be Invisible; range +30 ft" });
    fx.extraAttacks.push({
      name: "Telekinetic Shove",
      kind: "item",
      range: "30 ft",
      save: { ability: "str", dc: 8 + modifiers[ability] + pb },
      hitParts: [{ label: "Base", value: 8 }, { label: "Feat ability", value: modifiers[ability] }, { label: "Proficiency Bonus", value: pb }],
      damage: "Moved 5 ft",
      properties: [],
      notes: ["Bonus Action: a creature you can see moves 5 ft toward or away from you on a failed save."],
    });
  }
  if (has("ritual-caster")) {
    const pick = featPick(input, "ritual-caster");
    fx.spellGroups.push({ title: "Ritual Caster", ability: raised(pick, "int"), spells: ritualCasterSpells(input), note: "always prepared Ritual spells" });
    add("Ritual Caster", "Quick Ritual", "cast a prepared Ritual spell with its normal casting time, without a slot", LONG, { uses: 1, reset: "long" });
  }
  if (has("spell-sniper")) add("Spell Sniper", "Spell Sniper", "spell attacks ignore Half and Three-Quarters Cover and have no Disadvantage within 5 ft of an enemy; attack spells with a range of 10 ft or more reach 60 ft farther");
  if (has("spell-sniper")) fx.anyCantripNotes.push("Spell Sniper: spell attacks ignore Half and Three-Quarters Cover, have no Disadvantage within 5 ft of an enemy, and get +60 ft range (range 10 ft or more).");
  if (has("war-caster")) add("War Caster", "Reactive Spell", "when a creature provokes an Opportunity Attack, cast an action spell at it instead; Somatic components with full hands");

  // Weapon attacks
  if (has("grappler")) {
    note("Grappler: Punch and Grab: once per turn, a hit as part of the Attack action can deal damage and grapple. Advantage on attacks against a creature you're grappling; moving it (your size or smaller) costs no extra movement.", { unarmedOnly: true });
    note("Grappler: Advantage against a creature you're grappling.", { melee: true });
  }
  if (has("great-weapon-master")) note(`Great Weapon Master: +${pb} damage when you hit as part of the Attack action on your turn. Hew: after a Critical Hit or a kill, one attack with it as a Bonus Action.`, { property: "Heavy" });
  if (has("crusher")) note("Crusher: once per turn on a hit, move the target 5 ft; on a Critical Hit, attacks against it have Advantage until your next turn.", { damageType: "Bludgeoning", unarmed: true });
  if (has("piercer")) note("Piercer: once per turn on a hit, reroll one damage die; a Critical Hit adds one more damage die.", { damageType: "Piercing" });
  if (has("slasher")) note("Slasher: once per turn on a hit, the target's Speed drops by 10 ft until your next turn; on a Critical Hit, it has Disadvantage on attacks until then.", { damageType: "Slashing" });
  if (has("sharpshooter")) note("Sharpshooter: ignore Half and Three-Quarters Cover; no Disadvantage at long range or within 5 ft of an enemy.", { ranged: true });
  if (has("sentinel")) {
    note("Sentinel: an Opportunity Attack hit drops the creature's Speed to 0 for the turn.", { melee: true });
    add("Sentinel", "Guardian", "Opportunity Attack when a creature within 5 ft Disengages or hits someone other than you");
  }
  if (has("defensive-duelist")) add("Defensive Duelist", "Parry", `holding a Finesse weapon, Reaction when hit in melee: +${pb} AC against melee attacks until your next turn`);
  if (has("charger")) note("Charger: after moving 10 ft straight toward the target, +1d8 damage or push it 10 ft, once per turn.", { melee: true });
  if (has("mounted-combatant")) note("Mounted Combatant: Advantage against an unmounted creature within 5 ft of your mount that's smaller than the mount.", { melee: true });
  if (has("polearm-master")) {
    note(`Polearm Master: after the Attack action, Bonus Action attack with the other end for 1d4${fmt(modifiers.str)} Bludgeoning; Reaction attack when a creature enters your reach.`, { weapons: ["quarterstaff", "spear", "heavy-reach"] });
  }
  if (has("shield-master")) {
    note(`Shield Master: on a hit within 5 ft (Attack action), bash with your Shield: DC ${8 + modifiers.str + pb} Strength save or pushed 5 ft or Prone, once per turn.`, { melee: true });
    add("Shield Master", "Interpose Shield", "Reaction: no damage on a successful Dexterity save for half damage");
  }
  if (has("dual-wielder")) note("Dual Wielder: after attacking with a Light weapon (Attack action), Bonus Action attack with a different Melee weapon without Two-Handed (no positive modifier to damage).", { melee: true });
  if (has("poisoner")) {
    const ability = raised(featPick(input, "poisoner"), "dex");
    fx.extraAttacks.push({
      name: "Poisoned weapon",
      kind: "item",
      range: "Weapon",
      save: { ability: "con", dc: 8 + modifiers[ability] + pb },
      hitParts: [{ label: "Base", value: 8 }, { label: "Feat ability", value: modifiers[ability] }, { label: "Proficiency Bonus", value: pb }],
      damage: "2d8 Poison",
      properties: [],
      notes: ["Bonus Action to coat a weapon or ammunition (lasts 1 minute or until it hits). On a failed save the target also is Poisoned until the end of your next turn.", `Brew ${pb} doses with 1 hour of work and 50 GP of materials (Poisoner's Kit).`],
    });
  }
  return fx;
}

/** Tools a feat gives (Chef, Poisoner). */
export const FEAT_TOOLS: Record<string, string> = { chef: "Cook's Utensils", poisoner: "Poisoner's Kit" };
