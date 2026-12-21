import type { ClassChoiceKind, SpeciesOption } from "./types";

// Choices some classes make at level 1 (2024 rules), summarized.

export const FIGHTING_STYLES: SpeciesOption[] = [
  { id: "archery", name: "Archery", description: "+2 bonus to attack rolls with Ranged weapons." },
  { id: "blind-fighting", name: "Blind Fighting", description: "Blindsight with a range of 10 feet." },
  { id: "defense", name: "Defense", description: "+1 bonus to AC while you wear Light, Medium or Heavy armor." },
  { id: "dueling", name: "Dueling", description: "+2 damage with a Melee weapon held in one hand when you hold no other weapon." },
  { id: "great-weapon-fighting", name: "Great Weapon Fighting", description: "With a two-handed or Versatile melee weapon held in two hands, treat 1s and 2s on damage dice as 3s." },
  { id: "interception", name: "Interception", description: "Reaction: reduce damage to a creature within 5 feet of you by 1d10 + your Proficiency Bonus. Needs a Shield or weapon." },
  { id: "protection", name: "Protection", description: "Reaction when a creature attacks a target other than you within 5 feet of you: that attack roll, and every other attack roll against the target until the start of your next turn, has Disadvantage while the target stays within 5 feet of you. Needs a Shield." },
  { id: "thrown-weapon-fighting", name: "Thrown Weapon Fighting", description: "+2 damage with weapons that have the Thrown property when you throw them." },
  { id: "two-weapon-fighting", name: "Two-Weapon Fighting", description: "Add your ability modifier to the damage of the extra attack from fighting with two Light weapons." },
  { id: "unarmed-fighting", name: "Unarmed Fighting", description: "Unarmed Strikes deal 1d6 + Strength (1d8 with no weapons or Shield), and deal 1d4 to a creature you're grappling at the start of your turn." },
];

export const DIVINE_ORDERS: SpeciesOption[] = [
  { id: "protector", name: "Protector", description: "Training with Martial weapons and Heavy armor." },
  { id: "thaumaturge", name: "Thaumaturge", description: "One extra Cleric cantrip, and add your Wisdom modifier (minimum +1) to Arcana and Religion checks." },
];

export const PRIMAL_ORDERS: SpeciesOption[] = [
  { id: "magician", name: "Magician", description: "One extra Druid cantrip, and add your Wisdom modifier (minimum +1) to Arcana and Nature checks." },
  { id: "warden", name: "Warden", description: "Training with Martial weapons and Medium armor." },
];

/** Eldritch Invocations with no prerequisite above level 1. */
export const INVOCATIONS: SpeciesOption[] = [
  { id: "armor-of-shadows", name: "Armor of Shadows", description: "Cast Mage Armor on yourself without a spell slot." },
  { id: "eldritch-mind", name: "Eldritch Mind", description: "Advantage on Constitution saves to maintain Concentration." },
  { id: "pact-of-the-blade", name: "Pact of the Blade", description: "Conjure a pact weapon or bond with a magic weapon; you can use Charisma for its attacks and damage." },
  { id: "pact-of-the-chain", name: "Pact of the Chain", description: "Learn Find Familiar and cast it without a slot; your familiar can take special forms." },
  { id: "pact-of-the-tome", name: "Pact of the Tome", description: "A Book of Shadows grants three cantrips and two level 1 Ritual spells from any class list." },
];

export const CLASS_CHOICE_INFO: Record<ClassChoiceKind, { label: string; options: SpeciesOption[] }> = {
  fightingStyle: { label: "Fighting Style", options: FIGHTING_STYLES },
  divineOrder: { label: "Divine Order", options: DIVINE_ORDERS },
  primalOrder: { label: "Primal Order", options: PRIMAL_ORDERS },
  invocation: { label: "Eldritch Invocation", options: INVOCATIONS },
};
