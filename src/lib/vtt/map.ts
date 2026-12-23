// Battle maps and tokens: shapes shared by server and browser, and the grid rules they follow.
// Grid rules (2024): 1 square = 5 ft; entering a square costs 5 ft, diagonals too.
import { z } from "zod";

export const SIZES = ["Tiny", "Small", "Medium", "Large", "Huge", "Gargantuan"] as const;
export type TokenSize = (typeof SIZES)[number];

/** Squares a creature's space covers on a side (Tiny shares a square: drawn at half size). */
export const SIZE_SQUARES: Record<TokenSize, number> = { Tiny: 1, Small: 1, Medium: 1, Large: 2, Huge: 3, Gargantuan: 4 };

export const TOKEN_COLORS = ["#c0392b", "#d35400", "#d4a017", "#27ae60", "#16a085", "#2980b9", "#8e44ad", "#7f8c8d"] as const;

export const MAX_MAPS = 30;
export const MAX_TOKENS = 150;
export const MAX_SQUARES = 120;
/** Uploaded map images, as a data URL (Vercel refuses request bodies over 4.5 MB). */
export const MAX_IMAGE_CHARS = 4_000_000;

export interface MapToken {
  id: string;
  name: string;
  /** Top-left square, counted from 0. */
  x: number;
  y: number;
  size: TokenSize;
  color: string;
  /** Only the DM sees it. */
  hidden?: boolean;
  /** The player who may move it (their character's token). */
  ownerId?: string;
  characterId?: string;
  /** A monster from the SRD list (its stat block), or none for a token the DM fills in by hand. */
  monsterId?: string;
  /** A monster's or NPC's Hit Points and AC; characters' come from their sheets. Only the DM sees them. */
  hp?: number;
  maxHp?: number;
  tempHp?: number;
  ac?: number;
  /** Conditions on a monster or NPC (characters' are on their sheets). */
  conditions?: string[];
  /** What players see instead of a monster's HP. */
  health?: Health;
  /** A picture the DM uploaded (see lib/tokenImages.ts); a character's token shows its portrait instead. */
  imageId?: string;
}

export type Health = "unhurt" | "hurt" | "bloodied" | "down";
/** Bloodied: at or below half its Hit Points. */
export function healthOf(hp: number, maxHp: number): Health {
  if (hp <= 0) return "down";
  if (hp >= maxHp) return "unhurt";
  return hp <= maxHp / 2 ? "bloodied" : "hurt";
}

/** Out of the fight: a monster or NPC at 0 HP (monsters usually die at 0). */
export const isDown = (t: Pick<MapToken, "hp" | "maxHp" | "characterId">) => !t.characterId && t.maxHp !== undefined && (t.hp ?? t.maxHp) <= 0;

export interface MapGrid {
  cols: number;
  rows: number;
  /** Width of one square in image pixels (a blank map draws 70). */
  cell: number;
  /** Where the grid starts on the image, in image pixels. */
  offsetX: number;
  offsetY: number;
  showGrid: boolean;
}

/** The map players are looking at, without its image (fetched once per imageVersion). */
export interface MapView extends MapGrid {
  id: string;
  name: string;
  image?: { width: number; height: number; version: number };
  tokens: MapToken[];
  version: number;
}

export interface MapSummary {
  id: string;
  name: string;
  hasImage: boolean;
}

export const mapNameSchema = z.string().trim().min(1, "Give the map a name.").max(60, "Names up to 60 characters.");

export const gridSchema = z.object({
  cols: z.number().int().min(1).max(MAX_SQUARES),
  rows: z.number().int().min(1).max(MAX_SQUARES),
  cell: z.number().min(10).max(1000),
  offsetX: z.number().min(-1000).max(1000),
  offsetY: z.number().min(-1000).max(1000),
  showGrid: z.boolean(),
});

export const newTokenSchema = z.object({
  name: z.string().trim().min(1, "Give the token a name.").max(40, "Names up to 40 characters."),
  size: z.enum(SIZES),
  color: z.string().regex(/^#[0-9a-f]{6}$/i, "Pick a color."),
  hidden: z.boolean().optional(),
});

export const imageUploadSchema = z.object({
  dataUrl: z
    .string()
    .max(MAX_IMAGE_CHARS, "That image is too large even after shrinking it. Try a smaller file.")
    .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/, "Use a JPEG, PNG or WebP image."),
  width: z.number().int().min(50).max(8000),
  height: z.number().int().min(50).max(8000),
});

/** Feet between two squares: diagonals count the same as straight moves. */
export function feetBetween(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) * 5;
}

/** Keep a token's whole space on the map. */
export function clampToMap(x: number, y: number, size: TokenSize, grid: Pick<MapGrid, "cols" | "rows">): { x: number; y: number } {
  const n = SIZE_SQUARES[size];
  return { x: Math.max(0, Math.min(grid.cols - n, Math.round(x))), y: Math.max(0, Math.min(grid.rows - n, Math.round(y))) };
}

export const canMoveToken = (t: Pick<MapToken, "ownerId">, viewerId: string, dmId: string) => viewerId === dmId || (!!t.ownerId && t.ownerId === viewerId);

/** Tokens as a viewer may see them: players don't see hidden tokens or a monster's numbers, only its health. */
export function tokensFor(tokens: MapToken[], viewerId: string, dmId: string): MapToken[] {
  if (viewerId === dmId) return tokens;
  return tokens
    .filter((t) => !t.hidden)
    .map((t) => {
      if (t.maxHp === undefined || t.characterId) return t;
      const { hp, maxHp, tempHp, ac, ...rest } = t;
      void tempHp;
      void ac;
      return { ...rest, health: healthOf(hp ?? maxHp, maxHp) };
    });
}

/** A grid laid over an uploaded image, given how many squares it is across. */
export function gridForImage(width: number, height: number, squaresAcross: number): Pick<MapGrid, "cols" | "rows" | "cell"> {
  const cols = Math.max(1, Math.min(MAX_SQUARES, Math.round(squaresAcross)));
  const cell = width / cols;
  return { cols, rows: Math.max(1, Math.min(MAX_SQUARES, Math.round(height / cell))), cell };
}

/** Up to two initials for a token ("Goblin Boss" → "GB"). */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/** A free square for a new token, searching from the top-left (or the map's first square). */
export function freeSpot(tokens: MapToken[], size: TokenSize, grid: Pick<MapGrid, "cols" | "rows">, from = { x: 0, y: 0 }): { x: number; y: number } {
  const n = SIZE_SQUARES[size];
  const taken = (x: number, y: number) =>
    tokens.some((t) => {
      const m = SIZE_SQUARES[t.size];
      return x < t.x + m && t.x < x + n && y < t.y + m && t.y < y + n;
    });
  for (let y = from.y; y <= grid.rows - n; y++) for (let x = y === from.y ? from.x : 0; x <= grid.cols - n; x++) if (!taken(x, y)) return { x, y };
  return clampToMap(from.x, from.y, size, grid);
}
