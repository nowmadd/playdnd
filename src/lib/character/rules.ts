import {
  ABILITIES,
  EXTRA_LANGUAGE_COUNT,
  SKILLS,
  SKILL_INFO,
  STANDARD_LANGUAGES,
  getBackground,
  getClass,
  getFeat,
  getSpecies,
  type Ability,
  type AbilityScores,
  type Skill,
} from "../rules";
import type { CharacterInput } from "./schema";
import { abilityModifier, isValidPointBuy, isValidRolled, isValidStandardArray } from "./scores";

export const MAX_SCORE = 20;
export const STEPS = ["class", "background", "species", "abilities", "skills", "details"] as const;
export type Step = (typeof STEPS)[number];

export interface RuleError {
  step: Step;
  message: string;
}

/** Base scores plus the background's +2/+1 or +1/+1/+1 bonus. */
export function finalScores(input: Pick<CharacterInput, "baseScores" | "backgroundBonus" | "backgroundId">): AbilityScores {
  const scores = { ...input.baseScores };
  const bg = getBackground(input.backgroundId);
  if (!bg) return scores;
  const bonus = input.backgroundBonus;
  if (bonus.mode === "1-1-1") {
    for (const a of bg.abilities) scores[a] += 1;
  } else {
    scores[bonus.plus2] += 2;
    scores[bonus.plus1] += 1;
  }
  return scores;
}

/** Skills granted automatically (not chosen): currently just the background's. */
export function grantedSkills(backgroundId: string): Skill[] {
  return getBackground(backgroundId)?.skills ?? [];
}

/** Every skill the character is proficient in. */
export function proficientSkills(input: CharacterInput): Set<Skill> {
  return new Set([
    ...grantedSkills(input.backgroundId),
    ...input.classSkills,
    ...input.speciesSkills,
    ...input.featSkills,
  ]);
}

/** All origin feats the character has (background + Human Versatile). */
export function featIds(input: Pick<CharacterInput, "backgroundId" | "bonusFeat">): string[] {
  const ids: string[] = [];
  const bg = getBackground(input.backgroundId);
  if (bg) ids.push(bg.originFeat);
  if (input.bonusFeat) ids.push(input.bonusFeat);
  return ids;
}

/** Check a character against the 2024 creation rules. Returns an empty list when valid. */
export function validateCharacter(input: CharacterInput): RuleError[] {
  const errors: RuleError[] = [];
  const err = (step: Step, message: string) => errors.push({ step, message });

  // Class
  const cls = getClass(input.classId);
  if (!cls) {
    err("class", "Choose a class.");
  } else {
    const { count, from } = cls.skillChoices;
    if (input.classSkills.length !== count) err("skills", `Choose ${count} class skills.`);
    if (from !== "any" && input.classSkills.some((s) => !from.includes(s))) {
      err("skills", `A chosen skill is not on the ${cls.name} skill list.`);
    }
  }

  // Background
  const bg = getBackground(input.backgroundId);
  if (!bg) {
    err("background", "Choose a background.");
  } else {
    const b = input.backgroundBonus;
    if (b.mode === "2-1") {
      if (b.plus2 === b.plus1) err("background", "The +2 and +1 must go to different abilities.");
      if (!bg.abilities.includes(b.plus2) || !bg.abilities.includes(b.plus1)) {
        err("background", `${bg.name} can only raise ${bg.abilities.map((a) => a.toUpperCase()).join(", ")}.`);
      }
    }
  }

  // Species
  const sp = getSpecies(input.speciesId);
  if (!sp) {
    err("species", "Choose a species.");
  } else {
    if (sp.option && !sp.option.choices.some((c) => c.id === input.speciesOption)) {
      err("species", `Choose a ${sp.option.label}.`);
    }
    if (!sp.sizes.includes(input.size)) err("species", `${sp.name} can't be ${input.size}.`);
    const expected = (sp.skillChoiceFrom ? 1 : 0) + (sp.bonusSkillChoices ?? 0);
    if (input.speciesSkills.length !== expected) {
      err("skills", expected ? `Choose ${expected} skill${expected > 1 ? "s" : ""} from your species.` : "This species grants no skill choice.");
    }
    if (sp.skillChoiceFrom && !sp.bonusSkillChoices && input.speciesSkills.some((s) => !sp.skillChoiceFrom!.includes(s))) {
      err("skills", "Keen Senses must be Insight, Perception or Survival.");
    }
    if (sp.bonusOriginFeat) {
      const feat = getFeat(input.bonusFeat ?? "");
      if (!feat) err("species", "Choose an Origin feat (Versatile).");
      else if (bg && feat.id === bg.originFeat && !feat.repeatable) {
        err("species", `You already have ${feat.name} from your background.`);
      }
    } else if (input.bonusFeat) {
      err("species", "Only Humans gain a bonus Origin feat.");
    }
    const needsFeatSkills = input.bonusFeat === "skilled";
    if (needsFeatSkills && input.featSkills.length !== 3) err("skills", "Choose 3 skills for the Skilled feat.");
    if (!needsFeatSkills && input.featSkills.length) err("skills", "Feat skills only come from the Skilled feat.");
  }

  // Skills must not overlap: you can't pick a proficiency you already have.
  const all = [...grantedSkills(input.backgroundId), ...input.classSkills, ...input.speciesSkills, ...input.featSkills];
  if (new Set(all).size !== all.length) err("skills", "Each skill can only be chosen once. Pick a different skill for any duplicates.");
  if (all.some((s) => !(SKILLS as readonly string[]).includes(s))) err("skills", "Unknown skill.");

  // Ability scores
  const validMethod =
    input.scoreMethod === "standard" ? isValidStandardArray(input.baseScores)
    : input.scoreMethod === "pointBuy" ? isValidPointBuy(input.baseScores)
    : isValidRolled(input.baseScores);
  if (!validMethod) {
    const msg = {
      standard: "Assign each Standard Array value (15, 14, 13, 12, 10, 8) exactly once.",
      pointBuy: "Point buy scores must be 8–15 and cost at most 27 points.",
      roll: "Rolled scores must be between 3 and 18.",
    }[input.scoreMethod];
    err("abilities", msg);
  }
  if (bg) {
    const final = finalScores(input);
    if (ABILITIES.some((a) => final[a] > MAX_SCORE)) err("abilities", `No score can go above ${MAX_SCORE}.`);
  }

  // Details
  if (!input.name.trim()) err("details", "Give your character a name.");
  if (input.languages.length !== EXTRA_LANGUAGE_COUNT) err("details", `Choose ${EXTRA_LANGUAGE_COUNT} languages besides Common.`);
  if (new Set(input.languages).size !== input.languages.length) err("details", "Choose two different languages.");
  if (input.languages.some((l) => !(STANDARD_LANGUAGES as readonly string[]).includes(l))) err("details", "Unknown language.");

  return errors;
}

export interface DerivedStats {
  level: number;
  scores: AbilityScores;
  modifiers: AbilityScores;
  proficiencyBonus: number;
  maxHp: number;
  armorClass: number;
  armorClassNote: string;
  initiative: number;
  speed: number;
  darkvision: number;
  savingThrows: Record<Ability, { mod: number; proficient: boolean }>;
  skills: Record<Skill, { mod: number; proficient: boolean }>;
  passivePerception: number;
  spell?: { ability: Ability; saveDc: number; attack: number };
  feats: string[];
}

export function proficiencyBonusFor(level: number): number {
  return 2 + Math.floor((level - 1) / 4);
}

/** Compute everything shown on the character sheet. Assumes the input is valid. */
export function deriveStats(input: CharacterInput, level = 1): DerivedStats {
  const cls = getClass(input.classId);
  const sp = getSpecies(input.speciesId);
  const option = sp?.option?.choices.find((c) => c.id === input.speciesOption);

  const scores = finalScores(input);
  const modifiers = Object.fromEntries(ABILITIES.map((a) => [a, abilityModifier(scores[a])])) as AbilityScores;
  const pb = proficiencyBonusFor(level);

  // Level 1 HP is the full hit die; later levels use the fixed average (die / 2 + 1).
  const hitDie = cls?.hitDie ?? 8;
  const perLevel = modifiers.con + (sp?.hpPerLevel ?? 0);
  const maxHp = Math.max(1, hitDie + perLevel + (level - 1) * (hitDie / 2 + 1 + perLevel));

  // No equipment yet: AC assumes no armor.
  let armorClass = 10 + modifiers.dex;
  let armorClassNote = "Unarmored (10 + Dex)";
  if (cls?.unarmoredDefense) {
    armorClass = 10 + cls.unarmoredDefense.reduce((sum, a) => sum + modifiers[a], 0);
    armorClassNote = `Unarmored Defense (10 + ${cls.unarmoredDefense.map((a) => a[0].toUpperCase() + a.slice(1)).join(" + ")})`;
  }

  const feats = featIds(input);
  const initiative = modifiers.dex + (feats.includes("alert") ? pb : 0);

  const savingThrows = Object.fromEntries(
    ABILITIES.map((a) => {
      const proficient = cls?.savingThrows.includes(a) ?? false;
      return [a, { mod: modifiers[a] + (proficient ? pb : 0), proficient }];
    }),
  ) as DerivedStats["savingThrows"];

  const profSkills = proficientSkills(input);
  const skills = Object.fromEntries(
    SKILLS.map((s) => {
      const proficient = profSkills.has(s);
      return [s, { mod: modifiers[SKILL_INFO[s].ability] + (proficient ? pb : 0), proficient }];
    }),
  ) as DerivedStats["skills"];

  const spell = cls?.spellcasting
    ? {
        ability: cls.spellcasting.ability,
        saveDc: 8 + pb + modifiers[cls.spellcasting.ability],
        attack: pb + modifiers[cls.spellcasting.ability],
      }
    : undefined;

  return {
    level,
    scores,
    modifiers,
    proficiencyBonus: pb,
    maxHp,
    armorClass,
    armorClassNote,
    initiative,
    speed: option?.speed ?? sp?.speed ?? 30,
    darkvision: option?.darkvision ?? sp?.darkvision ?? 0,
    savingThrows,
    skills,
    passivePerception: 10 + skills.perception.mod,
    spell,
    feats,
  };
}
