// Shared shapes for a campaign table (server and browser) and the rule for who sees what.
import { z } from "zod";
import type { CombatMode } from "./combat";
import type { RollResult } from "./dice";

export const MAX_MEMBERS = 12;
export const POLL_MS = 2000;
/** With live updates connected, checks are only a backup. */
export const LIVE_POLL_MS = 10_000;
/** A window event the table fires after it refreshes, so an open full sheet checks too. */
export const TABLE_CHANGED = "hearthtable:table-changed";

export interface TableMember {
  userId: string;
  name: string;
  characterId?: string;
}

/** A campaign as its members see it. The invite code only goes to the DM. */
export interface CampaignView {
  id: string;
  name: string;
  dm: { userId: string; name: string };
  members: TableMember[];
  inviteCode?: string;
  activeMapId?: string;
  combatMode: CombatMode;
  /** The level new characters start at, and whether they get extra starting money for it. */
  startLevel: number;
  extraGold: boolean;
  createdAt: string;
}

/**
 * One line in the table's log. `to`:
 * - absent: everyone;
 * - "dm": the DM only (a player's whisper, or a DM's hidden roll);
 * - a user id: that player and the DM (a DM's whisper).
 */
export interface TableEvent {
  id: string;
  at: string;
  userId: string;
  name: string;
  kind: "chat" | "roll" | "system";
  text: string;
  roll?: RollResult;
  /** What a roll was for ("Stealth"). */
  label?: string;
  /** Several rolls in one line (an attack roll and its damage). */
  rolls?: { label: string; roll: RollResult }[];
  to?: string;
}

/** A character at the table, worked out from its sheet and saved play state. */
export interface PartyCard {
  characterId: string;
  ownerId: string;
  ownerName: string;
  name: string;
  summary: string;
  level: number;
  hp: number;
  maxHp: number;
  tempHp: number;
  armorClass: number;
  initiative: number;
  passivePerception: number;
  speed: number;
  conditions: string[];
  conditionIds: string[];
  exhaustion: number;
  concentration?: string;
  /** The DC of the Constitution save owed to keep Concentration after damage. */
  concentrationSave?: number;
  dodging: boolean;
  dead: boolean;
  stable: boolean;
  deathSaves: { successes: number; failures: number };
  /** Attacks and damaging cantrips, for rolling them at the table. */
  attacks: {
    name: string;
    bonus?: number;
    damage: string;
    range?: string;
    save?: { ability: string; dc: number; half?: boolean };
    /** No attack roll or save: the damage just lands (Magic Missile, a smite). */
    auto?: boolean;
    /** A leveled spell: its name, and what a later use takes (Witch Bolt's bolt each turn). */
    spell?: string;
    later?: "action" | "bonus" | "free";
    note?: string;
  }[];
  spellDc?: number;
  /** A fingerprint of the character's portrait (none without one): its token picture's URL changes with it. */
  portrait?: string;
  /** Limited-use features to use at the table (Second Wind, Rage…). */
  features: { name: string; value: string; uses: number; left: number; use?: "action" | "bonus" | "reaction"; heal?: string }[];
  /** Spell slots with how many are spent ("pact" for Pact Magic). */
  slots: { key: string; level: number; count: number; used: number; pact?: boolean }[];
  /** What's been used since the start of the character's turn. */
  turn: { action: boolean; bonus: boolean; reaction: boolean; dash: boolean; disengage: boolean; deathSave: boolean };
  movementLeft: number;
  heroicInspiration: boolean;
  /** Ability modifiers and saving throw bonuses (with proficiency marked), STR to CHA. */
  abilities: { ability: "str" | "dex" | "con" | "int" | "wis" | "cha"; mod: number; save: number; proficient: boolean }[];
  /** Spells the character can cast (details come from the spell list in the browser). */
  spells: { id: string; source: string; note?: string }[];
}

/** The fight as a viewer sees it: players don't see hidden creatures in the order, or results waiting for the DM. */
export interface CombatView {
  mapId: string;
  round: number;
  order: { tokenId: string; initiative: number | null; reaction?: boolean; surprised?: boolean }[];
  /** Whose turn it is (absent for players when it's a hidden creature's). */
  currentTokenId?: string;
  /** Damage and healing waiting for the DM's Apply. */
  pending?: { id: string; at: string; title: string; targets: { tokenId: string; name: string; amount: number; heal?: boolean; crit?: boolean; lines: string[] }[] }[];
  /** Conditions that end on their own (or with a save at the end of each turn). */
  timers: { id: string; tokenId: string; condition: string; until: "start" | "end"; of: string; count: number | null; save?: { ability: string; dc: number } }[];
  /** Opportunity Attacks the viewer may take (the DM sees all). */
  prompts: { id: string; attacker: string; target: string; at: string }[];
  /** Monsters' spent Recharge abilities and Legendary Actions (DM only). */
  foes?: Record<string, { spent?: string[]; legendary?: number; lair?: boolean; dodging?: boolean }>;
  version: number;
}

export function canSee(e: Pick<TableEvent, "to" | "userId">, viewerId: string, dmId: string): boolean {
  if (!e.to || e.userId === viewerId) return true;
  if (e.to === "dm") return viewerId === dmId;
  return e.to === viewerId || viewerId === dmId;
}

/** A Mongo filter with the same meaning as canSee. */
export function visibleFilter(viewerId: string, dmId: string): Record<string, unknown> {
  if (viewerId === dmId) return {};
  return { $or: [{ to: { $exists: false } }, { userId: viewerId }, { to: viewerId }] };
}

export const campaignNameSchema = z.string().trim().min(1, "Give the campaign a name.").max(60, "Names up to 60 characters.");

export const messageSchema = z.object({
  kind: z.enum(["chat", "roll"]),
  text: z.string().trim().min(1, "Type something first.").max(500, "Messages up to 500 characters."),
  /** For rolls: what the roll is for ("Stealth", "Longsword attack"). */
  label: z.string().trim().max(60).optional(),
  /** "dm", a member's user id, or nothing for everyone. */
  to: z.string().max(40).optional(),
});
export type MessageInput = z.infer<typeof messageSchema>;

export const inviteCodeSchema = z.string().trim().regex(/^[A-Za-z0-9]{6,16}$/, "That invite code isn't valid.");
