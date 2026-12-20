import { z } from "zod";
import { ABILITIES, SKILLS } from "../rules/types";

const ability = z.enum(ABILITIES);
const skill = z.enum(SKILLS);
const score = z.number().int().min(1).max(30);

export const abilityScoresSchema = z.object({
  str: score,
  dex: score,
  con: score,
  int: score,
  wis: score,
  cha: score,
});

export const backgroundBonusSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("2-1"), plus2: ability, plus1: ability }),
  z.object({ mode: z.literal("1-1-1") }),
]);

/** Everything the player chooses while creating a character. */
export const characterInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  classId: z.string().min(1),
  backgroundId: z.string().min(1),
  speciesId: z.string().min(1),
  speciesOption: z.string().optional(),
  size: z.enum(["Small", "Medium"]),
  scoreMethod: z.enum(["standard", "pointBuy", "roll"]),
  baseScores: abilityScoresSchema,
  backgroundBonus: backgroundBonusSchema,
  classSkills: z.array(skill).max(4),
  /** Skills from species traits (Elf Keen Senses, Human Skillful). */
  speciesSkills: z.array(skill).max(2),
  /** Human Versatile: an extra Origin feat. */
  bonusFeat: z.string().optional(),
  /** Skills from the Skilled feat, when taken through Human Versatile. */
  featSkills: z.array(skill).max(3),
  languages: z.array(z.string()).max(2),
  alignment: z.string().max(40).optional(),
  backstory: z.string().max(4000).optional(),
});

export type CharacterInput = z.infer<typeof characterInputSchema>;

/** A saved character, as returned to pages (id as a string, not an ObjectId). */
export interface Character extends CharacterInput {
  id: string;
  level: number;
  createdAt: string;
  updatedAt: string;
}
