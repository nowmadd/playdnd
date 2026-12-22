import { z } from "zod";
import { ABILITIES, SKILLS } from "../rules/types";
import type { CurrentSpells, LevelUp } from "./advancement";
import type { PlayState } from "./play";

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

const castingAbility = z.enum(["int", "wis", "cha"]);

const magicInitiatePick = z.object({
  cantrips: z.array(z.string()).max(2),
  spell: z.string().optional(),
  /** Magic Initiate lets the player choose Int, Wis or Cha for these spells. */
  ability: castingAbility.optional(),
});
export type MagicInitiatePick = z.infer<typeof magicInitiatePick>;

/** Everything the player chooses while creating a character. */
export const characterInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  classId: z.string().min(1),
  backgroundId: z.string().min(1),
  speciesId: z.string().min(1),
  speciesOption: z.string().optional(),
  /** Spellcasting ability for lineage/legacy spells (Elf, Gnome, Tiefling). */
  speciesSpellAbility: castingAbility.optional(),
  size: z.enum(["Small", "Medium"]),
  scoreMethod: z.enum(["standard", "pointBuy", "roll", "manual"]),
  baseScores: abilityScoresSchema,
  backgroundBonus: backgroundBonusSchema,
  classSkills: z.array(skill).max(4),
  /** Skills from species traits (Elf Keen Senses, Human Skillful). */
  speciesSkills: z.array(skill).max(2),
  /** Human Versatile: an extra Origin feat. */
  bonusFeat: z.string().optional(),
  /** Spell list for Magic Initiate taken through Human Versatile. */
  bonusFeatList: z.enum(["Cleric", "Druid", "Wizard"]).optional(),
  /** Skills from every Skilled feat (3 picks each, skills or tools). */
  featSkills: z.array(skill).max(6),
  /** Tools from every Skilled feat; together with featSkills they fill the picks. */
  featTools: z.array(z.string()).max(6).optional(),
  /** Level 1 class options: Fighting Style, Divine Order, Primal Order, Eldritch Invocation. */
  classChoices: z
    .object({
      fightingStyle: z.string().optional(),
      divineOrder: z.string().optional(),
      primalOrder: z.string().optional(),
      invocation: z.string().optional(),
    })
    .optional(),
  /** Weapon kinds (weapon ids) whose mastery properties the character can use. */
  weaponMasteries: z.array(z.string()).max(3).optional(),
  /** Tool picks, keyed by where they come from ("background", "class", "feat:crafter", ...). */
  toolChoices: z.record(z.string(), z.array(z.string()).max(3)).optional(),
  /** Rogue Expertise: proficient skills whose Proficiency Bonus is doubled. */
  expertise: z.array(skill).max(2).optional(),
  /** Class spells chosen at level 1 (spell ids). */
  spells: z
    .object({
      cantrips: z.array(z.string()).max(6),
      prepared: z.array(z.string()).max(6),
      spellbook: z.array(z.string()).max(6).optional(),
    })
    .optional(),
  /**
   * Magic Initiate picks, keyed by where the feat came from: "background", "bonus" (Human Versatile),
   * or "level4", "level8", … for feats taken when leveling up.
   */
  magicInitiate: z
    .record(z.string().regex(/^(background|bonus|level\d{1,2})$/), magicInitiatePick)
    .refine((o) => Object.keys(o).length <= 8, "Too many Magic Initiate picks.")
    .optional(),
  languages: z.array(z.string()).max(3),
  /** Starting equipment: which class option (index into the class's kits), and the background's items or 50 GP. */
  equipment: z
    .object({
      classKit: z.number().int().min(0).max(2),
      background: z.enum(["items", "gold"]),
      /** Things bought with the starting gold. */
      purchases: z
        .array(
          z.object({
            id: z.string().optional(),
            name: z.string().trim().min(1).max(60),
            cost: z.number().min(0).max(100000),
            quantity: z.number().int().min(1).max(99),
          }),
        )
        .max(40)
        .optional(),
    })
    .optional(),
  /** Pact of the Tome: 3 cantrips and 2 level 1 Ritual spells from any class list. */
  tomeSpells: z.object({ cantrips: z.array(z.string()).max(3), rituals: z.array(z.string()).max(2) }).optional(),
  alignment: z.string().max(40).optional(),
  backstory: z.string().max(4000).optional(),
});

export type CharacterInput = z.infer<typeof characterInputSchema>;

/** A saved character, as returned to pages (id as a string, not an ObjectId). */
export interface Character extends CharacterInput {
  id: string;
  level: number;
  /** HP, conditions and spent resources during play (see play.ts). Kept apart from the build so editing doesn't reset it. */
  play?: PlayState;
  /** Goes up on every save of `play`, so a stale sheet can't overwrite a newer change (from the DM's table). */
  playRev?: number;
  /** Portrait as a small JPEG/PNG/WebP data URL (resized in the browser before upload). */
  portrait?: string;
  /** Choices made at each level gained (entry 0 is level 2). See advancement.ts. */
  advancement?: LevelUp[];
  /** Spell lists changed during play (rests). They replace the built lists. */
  current?: CurrentSpells;
  /** Being built to a higher starting level (see startLevel.ts). */
  build?: { targetLevel: number; campaignId?: string; extraGold?: boolean };
  createdAt: string;
  updatedAt: string;
}

/** A portrait: a base64 JPEG, PNG or WebP data URL (no SVG, which could carry script), at most ~300 KB. */
export const portraitSchema = z
  .string()
  .max(300_000, "That image is too large.")
  .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/, "Use a JPEG, PNG or WebP image.");
